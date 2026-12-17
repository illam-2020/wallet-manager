import Dexie, { Table } from 'dexie';
import type {
  Transaction,
  Friend,
  Occasion,
  OccasionExpense,
  Prepayment,
  Settings,
  SyncQueueItem,
  SyncConflict,
  PocketInventory,
  DenominationKey,
  Loan,
  Asset
} from '../types';

export class WalletDB extends Dexie {
  transactions!: Table<Transaction, string>;
  friends!: Table<Friend, string>;
  occasions!: Table<Occasion, string>;
  occasionExpenses!: Table<OccasionExpense, string>;
  prepayments!: Table<Prepayment, string>;
  loans!: Table<Loan, string>;
  assets!: Table<Asset, string>;
  pocketInventory!: Table<{ denomination: DenominationKey; count: number }, DenominationKey>;
  settings!: Table<Settings, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  syncConflicts!: Table<SyncConflict, number>;

  constructor() {
    super('LkrWalletDB');
    this.version(3).stores({
      transactions: '++id, date, type, category, paymentMethod, friendId, occasionId, syncedAt, deletedAt, createdAt',
      friends: '++id, name, syncedAt, deletedAt, createdAt',
      occasions: '++id, title, date, syncedAt, deletedAt, createdAt',
      occasionExpenses: '++id, occasionId, paidBy, syncedAt, deletedAt, createdAt',
      prepayments: '++id, occasionId, friendId, syncedAt, deletedAt, createdAt',
      loans: '++id, friendId, direction, occasionId, syncedAt, deletedAt, createdAt',
      assets: '++id, name, type, value, syncedAt, deletedAt, createdAt',
      pocketInventory: 'denomination',
      settings: 'key, updatedAt',
      syncQueue: '++id, entity, entityId, action, retries, createdAt',
      syncConflicts: '++id, entity, entityId, resolvedAt, createdAt'
    });

    // Hooks for auto-timestamps
    this.transactions.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.transactions.hook('updating', (mods, primKey, obj) => {
      return { ...mods, updatedAt: Date.now() };
    });

    this.friends.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.friends.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));

    this.occasions.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.occasions.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));

    this.occasionExpenses.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.occasionExpenses.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));

    this.prepayments.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.prepayments.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));

    this.loans.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
      if (!obj.repaidAmount) obj.repaidAmount = 0;
    });

    this.loans.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));

    this.assets.hook('creating', (primKey, obj) => {
      const now = Date.now();
      obj.createdAt = now;
      obj.updatedAt = now;
      if (!obj.syncedAt) obj.syncedAt = 0;
    });

    this.assets.hook('updating', (mods) => ({ ...mods, updatedAt: Date.now() }));
  }
}

export const db = new WalletDB();

// Initialize default pocket inventory (idempotent: safe under StrictMode double-mount)
let pocketInitPromise: Promise<void> | null = null;
export function initializePocketInventory(): Promise<void> {
  if (pocketInitPromise) return pocketInitPromise;
  pocketInitPromise = (async () => {
    const DENOMINATIONS: DenominationKey[] = [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1];
    const existing = await db.pocketInventory.toArray();
    const have = new Set(existing.map(r => r.denomination));
    const missing = DENOMINATIONS.filter(d => !have.has(d));
    if (missing.length > 0) {
      await db.pocketInventory.bulkAdd(missing.map(denomination => ({ denomination, count: 0 })));
    }
  })().catch((err) => {
    console.warn('Pocket init skipped:', err);
  });
  return pocketInitPromise;
}

// Initialize default settings
export async function initializeSettings(): Promise<void> {
  const defaults: Settings[] = [
    { key: 'lastFullSync', value: '0', updatedAt: Date.now() },
    { key: 'schemaVersion', value: '1', updatedAt: Date.now() },
    { key: 'pinHash', value: '', updatedAt: Date.now() },
    { key: 'pinSalt', value: '', updatedAt: Date.now() },
    { key: 'encryptedRefreshToken', value: '', updatedAt: Date.now() },
    { key: 'encryptedAccessToken', value: '', updatedAt: Date.now() },
    { key: 'tokenExpiresAt', value: '0', updatedAt: Date.now() },
    { key: 'spreadsheetId', value: '', updatedAt: Date.now() },
    { key: 'currency', value: 'LKR', updatedAt: Date.now() },
    { key: 'theme', value: 'light', updatedAt: Date.now() }
  ];

  for (const setting of defaults) {
    const existing = await db.settings.get(setting.key);
    if (!existing) {
      await db.settings.put(setting);
    }
  }
}

export async function getSetting(key: string): Promise<string | undefined> {
  const setting = await db.settings.get(key);
  return setting?.value;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value, updatedAt: Date.now() });
}
