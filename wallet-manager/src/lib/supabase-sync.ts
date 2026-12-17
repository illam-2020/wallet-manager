import { db } from './db';
import { supabase } from './supabase';

interface SyncTableConfig {
  /** Table name in both Dexie and Supabase */
  name: string;
  /** Primary key field (besides the Supabase user_id column) */
  pk: string;
  /** Whether rows carry an `updatedAt` timestamp for last-write-wins */
  hasTimestamp: boolean;
}

const TABLES: SyncTableConfig[] = [
  { name: 'transactions', pk: 'id', hasTimestamp: true },
  { name: 'friends', pk: 'id', hasTimestamp: true },
  { name: 'occasions', pk: 'id', hasTimestamp: true },
  { name: 'occasionExpenses', pk: 'id', hasTimestamp: true },
  { name: 'prepayments', pk: 'id', hasTimestamp: true },
  { name: 'loans', pk: 'id', hasTimestamp: true },
  { name: 'assets', pk: 'id', hasTimestamp: true },
  { name: 'pocketInventory', pk: 'denomination', hasTimestamp: false },
  { name: 'settings', pk: 'key', hasTimestamp: true }
];

export interface SyncSummary {
  pushed: Record<string, number>;
  pulled: Record<string, number>;
  totalPushed: number;
  totalPulled: number;
}

type Row = Record<string, unknown>;

function ensureClient() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env');
  return supabase;
}

function stripUser(row: Row): Row {
  const rest: Row = { ...row };
  delete rest.user_id;
  return rest;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        if (obj[key] !== undefined) acc[key] = sortKeys(obj[key]);
        return acc;
      }, {});
  }
  return value;
}

function rowsEqual(a: Row, b: Row): boolean {
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function upsertRows(table: string, rows: Row[], userId: string, onConflict: string): Promise<void> {
  if (rows.length === 0) return;
  const client = ensureClient();
  for (const batch of chunk(rows, 500)) {
    const { error } = await client
      .from(table)
      .upsert(batch.map(row => ({ ...row, user_id: userId })), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

function emptySummary(): SyncSummary {
  return { pushed: {}, pulled: {}, totalPushed: 0, totalPulled: 0 };
}

/**
 * Upload every local Dexie record to Supabase (upsert). Existing rows for the
 * same user are overwritten with the local version. Used on first connect to
 * migrate local data to the cloud.
 */
export async function uploadLocalDataToSupabase(userId: string): Promise<SyncSummary> {
  ensureClient();
  const summary = emptySummary();

  for (const config of TABLES) {
    const localRows = (await db.table(config.name).toArray()) as Row[];
    const rows = localRows.map(row => stripUser(row));
    await upsertRows(config.name, rows, userId, `user_id,${config.pk}`);
    summary.pushed[config.name] = rows.length;
    summary.totalPushed += rows.length;
  }

  return summary;
}

/**
 * Two-way sync with last-write-wins conflict resolution.
 *  - Local rows missing remotely or newer than remote → pushed.
 *  - Remote rows missing locally or newer than local → pulled into Dexie.
 */
export async function syncWithSupabase(userId: string): Promise<SyncSummary> {
  const client = ensureClient();
  const summary = emptySummary();

  for (const config of TABLES) {
    const { data: remoteData, error } = await client
      .from(config.name)
      .select('*')
      .eq('user_id', userId);
    if (error) throw new Error(`${config.name}: ${error.message}`);

    const remoteRows = (remoteData || []) as Row[];
    const localRows = (await db.table(config.name).toArray()) as Row[];

    const remoteByKey = new Map<string, Row>();
    for (const row of remoteRows) remoteByKey.set(String(row[config.pk]), row);
    const localByKey = new Map<string, Row>();
    for (const row of localRows) localByKey.set(String(row[config.pk]), row);

    const toPush: Row[] = [];
    const toPull: Row[] = [];

    for (const local of localRows) {
      const key = String(local[config.pk]);
      const remote = remoteByKey.get(key);
      const localClean = stripUser(local);

      if (!remote) {
        toPush.push(localClean);
        continue;
      }

      const remoteClean = stripUser(remote);

      if (config.hasTimestamp) {
        const localTime = Number(local.updatedAt || 0);
        const remoteTime = Number(remote.updatedAt || 0);
        if (localTime > remoteTime) toPush.push(localClean);
        else if (remoteTime > localTime) toPull.push(remoteClean);
      } else if (!rowsEqual(localClean, remoteClean)) {
        // No timestamp (pocket inventory): local state wins.
        toPush.push(localClean);
      }
    }

    for (const remote of remoteRows) {
      const key = String(remote[config.pk]);
      if (!localByKey.has(key)) toPull.push(stripUser(remote));
    }

    await upsertRows(config.name, toPush, userId, `user_id,${config.pk}`);
    if (toPull.length > 0) {
      await db.table(config.name).bulkPut(toPull);
    }

    summary.pushed[config.name] = toPush.length;
    summary.pulled[config.name] = toPull.length;
    summary.totalPushed += toPush.length;
    summary.totalPulled += toPull.length;
  }

  return summary;
}

/** Human-readable one-line description of a sync run. */
export function describeSyncSummary(summary: SyncSummary, verb: 'Uploaded' | 'Synced' = 'Synced'): string {
  if (verb === 'Uploaded') {
    return `Uploaded ${summary.totalPushed} record${summary.totalPushed !== 1 ? 's' : ''} to Supabase.`;
  }
  return `Synced: pushed ${summary.totalPushed}, pulled ${summary.totalPulled} record${summary.totalPulled !== 1 ? 's' : ''}.`;
}
