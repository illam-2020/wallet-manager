import { db } from "./db";
import { batchWriteToSheets, readAllFromSheets } from "./sheets-api";
import type {
  Transaction,
  Friend,
  Occasion,
  OccasionExpense,
  Prepayment,
  PocketInventory,
  Settings,
  SyncQueueItem,
  SyncEntity,
  DenominationKey,
  Loan,
  Asset
} from "../types";
import { DENOMINATIONS } from "./denomination";

const SYNC_INTERVAL = 30_000; // 30 seconds
const BATCH_SIZE = 50;

export interface SyncStatus {
  isSyncing: boolean;
  lastSync: number | null;
  pendingCount: number;
  error: string | null;
}

let syncTimer: ReturnType<typeof setInterval> | null = null;
let isSyncing = false;
let spreadsheetId = "";
let statusCallback: ((status: SyncStatus) => void) | null = null;
let lastError: string | null = null;

export function setSyncStatusCallback(cb: ((status: SyncStatus) => void) | null): void {
  statusCallback = cb;
}

export function setSpreadsheetId(id: string): void {
  spreadsheetId = id;
}

async function getLastSyncTime(): Promise<number | null> {
  const row = await db.settings.get("lastFullSync");
  return row ? Number(row.value) || null : null;
}

async function emit(patch: Partial<SyncStatus> = {}): Promise<void> {
  if (!statusCallback) return;
  statusCallback({
    isSyncing,
    lastSync: await getLastSyncTime(),
    pendingCount: await db.syncQueue.count(),
    error: lastError,
    ...patch
  });
}

export function startSyncLoop(): void {
  if (syncTimer) return;
  void performFullSync();
  syncTimer = setInterval(() => { void performFullSync(); }, SYNC_INTERVAL);
}

export function stopSyncLoop(): void {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

export async function performFullSync(): Promise<void> {
  if (isSyncing || !spreadsheetId) return;

  isSyncing = true;
  lastError = null;
  await emit();

  try {
    await pushLocalChanges();
    await pullRemoteChanges();
    await db.settings.put({ key: "lastFullSync", value: String(Date.now()), updatedAt: Date.now() });
    lastError = null;
  } catch (err) {
    lastError = err instanceof Error ? err.message : "Sync failed";
    console.error("Sync failed:", err);
  } finally {
    isSyncing = false;
    await emit();
  }
}

async function pushLocalChanges(): Promise<void> {
  const pending = await db.syncQueue.orderBy("createdAt").limit(BATCH_SIZE).toArray();
  if (pending.length === 0) return;

  const grouped: Record<string, SyncQueueItem[]> = {};
  for (const item of pending) {
    (grouped[item.entity] ||= []).push(item);
  }

  const done: number[] = [];
  for (const [entity, items] of Object.entries(grouped)) {
    try {
      await pushEntityChanges(entity as SyncEntity, items);
      for (const item of items) {
        if (item.id !== undefined) done.push(item.id);
      }
    } catch (err) {
      console.error(`Failed to push ${entity}:`, err);
      for (const item of items) {
        if (item.id !== undefined) {
          await db.syncQueue.update(item.id, { retries: (item.retries || 0) + 1 });
        }
      }
    }
  }

  if (done.length) await db.syncQueue.bulkDelete(done);
}

async function pushEntityChanges(entity: SyncEntity, _items: SyncQueueItem[]): Promise<void> {
  const payload: Parameters<typeof batchWriteToSheets>[1] = {};

  switch (entity) {
    case "transactions": {
      payload.transactions = await db.transactions.toArray();
      break;
    }
    case "friends": {
      payload.friends = await db.friends.toArray();
      break;
    }
    case "occasions": {
      payload.occasions = await db.occasions.toArray();
      break;
    }
    case "occasionExpenses": {
      payload.occasionExpenses = await db.occasionExpenses.toArray();
      break;
    }
    case "prepayments": {
      payload.prepayments = await db.prepayments.toArray();
      break;
    }
    case "assets": {
      payload.assets = await db.assets.toArray();
      break;
    }
    case "pocketInventory": {
      const rows = await db.pocketInventory.toArray();
      const pocket: PocketInventory = {};
      for (const { denomination, count } of rows) pocket[denomination] = count;
      payload.pocketInventory = pocket;
      break;
    }
    case "settings": {
      // Never push device-local secrets or sync bookkeeping to the sheet.
      const LOCAL_ONLY = new Set([
        "spreadsheetId",
        "pinHash",
        "pinSalt",
        "encryptedAccessToken",
        "encryptedRefreshToken",
        "tokenExpiresAt",
        "lastFullSync"
      ]);
      payload.settings = (await db.settings.toArray()).filter(s => !LOCAL_ONLY.has(s.key));
      break;
    }
  }

  await batchWriteToSheets(spreadsheetId, payload);
}

async function pullRemoteChanges(): Promise<void> {
  const lastSync = (await getLastSyncTime()) || 0;
  const remote = await readAllFromSheets(spreadsheetId);

  await mergeCollection<Transaction>(remote.transactions, "transactions", lastSync);
  await mergeCollection<Friend>(remote.friends, "friends", lastSync);
  await mergeCollection<Occasion>(remote.occasions, "occasions", lastSync);
  await mergeCollection<OccasionExpense>(remote.occasionExpenses, "occasionExpenses", lastSync);
  await mergeCollection<Prepayment>(remote.prepayments, "prepayments", lastSync);
  await mergeCollection<Asset>(remote.assets || [], "assets", lastSync);
  await mergePocketInventory(remote.pocketInventory);
  await mergeSettings(remote.settings);
}

type CollectionName = "transactions" | "friends" | "occasions" | "occasionExpenses" | "prepayments" | "assets";

export async function mergeCollection<T extends { id: string; syncedAt?: number; deletedAt?: number }>(
  remoteRows: T[],
  collection: CollectionName,
  lastSync: number
): Promise<void> {
  const table = db.table(collection) as unknown as {
    get(id: string): Promise<T | undefined>;
    put(row: T): Promise<unknown>;
    delete(id: string): Promise<void>;
  };

  for (const remote of remoteRows) {
    if (!remote?.id) continue;

    if (remote.deletedAt && remote.deletedAt > lastSync) {
      await table.delete(remote.id);
      continue;
    }

    const local = await table.get(remote.id);
    if (!local) {
      if (!remote.deletedAt) await table.put({ ...remote, syncedAt: Date.now() });
      continue;
    }

    const remoteTime = remote.syncedAt || 0;
    const localTime = local.syncedAt || 0;
    if (remoteTime > localTime) {
      await table.put({ ...remote, syncedAt: remoteTime });
    }
  }
}

async function mergePocketInventory(remote: PocketInventory): Promise<void> {
  const local = await db.pocketInventory.toArray();
  const localMap = new Map<number, number>();
  for (const row of local) localMap.set(row.denomination, row.count);

  for (const denom of DENOMINATIONS) {
    // The physical pocket is the source of truth on this device, so keep the
    // local count but make sure every denomination has a row.
    const count = localMap.get(denom) ?? remote[denom] ?? 0;
    await db.pocketInventory.put({ denomination: denom as DenominationKey, count });
  }
}

async function mergeSettings(remote: Settings[]): Promise<void> {
  for (const row of remote) {
    if (!row?.key) continue;
    const local = await db.settings.get(row.key);
    if (!local || (row.updatedAt && row.updatedAt > local.updatedAt)) {
      await db.settings.put(row);
    }
  }
}

// Queue helpers used by the data hooks

export async function queueCreate(entity: SyncEntity, entityId: string, payload: Record<string, unknown>): Promise<void> {
  await db.syncQueue.add({ entity, entityId, action: "CREATE", payload, retries: 0, createdAt: Date.now() });
}

export async function queueUpdate(entity: SyncEntity, entityId: string, payload: Record<string, unknown>): Promise<void> {
  await db.syncQueue.add({ entity, entityId, action: "UPDATE", payload, retries: 0, createdAt: Date.now() });
}

export async function queueDelete(entity: SyncEntity, entityId: string): Promise<void> {
  await db.syncQueue.add({ entity, entityId, action: "DELETE", payload: {}, retries: 0, createdAt: Date.now() });
}
