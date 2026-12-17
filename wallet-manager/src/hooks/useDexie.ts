import { useState, useEffect, useCallback } from "react";
import { db } from "../lib/db";
import type {
  Transaction,
  Friend,
  Occasion,
  OccasionExpense,
  Prepayment,
  PocketInventory,
  Settings,
  DenominationKey,
  SyncQueueItem,
  Asset
} from "../types";
import { DENOMINATIONS } from "../lib/denomination";
import { generateId } from "../lib/utils";
import { queueCreate, queueUpdate, queueDelete } from "../lib/sync-engine";

// Transaction hooks
export function useTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.transactions.where("deletedAt").equals(0).toArray();
      // Newest first (ISO date, then creation order as a tie-breaker).
      data.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
      setTransactions(data);
      setLoading(false);
    };
    load();
  }, []);

  const addTransaction = useCallback(async (tx: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newTx: Transaction = {
      ...tx,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.transactions.add(newTx);
    await queueCreate("transactions", newTx.id, newTx as unknown as Record<string, unknown>);
    setTransactions(prev => [newTx, ...prev]);
    return newTx;
  }, []);

  const updateTransaction = useCallback(async (id: string, updates: Partial<Transaction>) => {
    await db.transactions.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("transactions", id, updates as unknown as Record<string, unknown>);
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updates, updatedAt: Date.now() } : t));
  }, []);

  const deleteTransaction = useCallback(async (id: string) => {
    await db.transactions.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("transactions", id);
    setTransactions(prev => prev.filter(t => t.id !== id));
  }, []);

  return { transactions, loading, addTransaction, updateTransaction, deleteTransaction };
}

// Friend hooks
export function useFriends() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.friends
        .where("deletedAt")
        .equals(0)
        .sortBy("name");
      setFriends(data);
      setLoading(false);
    };
    load();
  }, []);

  const addFriend = useCallback(async (friend: Omit<Friend, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newFriend: Friend = {
      ...friend,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.friends.add(newFriend);
    await queueCreate("friends", newFriend.id, newFriend as unknown as Record<string, unknown>);
    setFriends(prev => [...prev, newFriend].sort((a, b) => a.name.localeCompare(b.name)));
    return newFriend;
  }, []);

  const updateFriend = useCallback(async (id: string, updates: Partial<Friend>) => {
    await db.friends.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("friends", id, updates as unknown as Record<string, unknown>);
    setFriends(prev => prev.map(f => f.id === id ? { ...f, ...updates, updatedAt: Date.now() } : f));
  }, []);

  const deleteFriend = useCallback(async (id: string) => {
    await db.friends.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("friends", id);
    setFriends(prev => prev.filter(f => f.id !== id));
  }, []);

  return { friends, loading, addFriend, updateFriend, deleteFriend };
}

// Occasion hooks
export function useOccasions() {
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.occasions
        .where("deletedAt")
        .equals(0)
        .reverse()
        .sortBy("date");
      setOccasions(data);
      setLoading(false);
    };
    load();
  }, []);

  const addOccasion = useCallback(async (occasion: Omit<Occasion, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newOccasion: Occasion = {
      ...occasion,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.occasions.add(newOccasion);
    await queueCreate("occasions", newOccasion.id, newOccasion as unknown as Record<string, unknown>);
    setOccasions(prev => [newOccasion, ...prev]);
    return newOccasion;
  }, []);

  const updateOccasion = useCallback(async (id: string, updates: Partial<Occasion>) => {
    await db.occasions.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("occasions", id, updates as unknown as Record<string, unknown>);
    setOccasions(prev => prev.map(o => o.id === id ? { ...o, ...updates, updatedAt: Date.now() } : o));
  }, []);

  const deleteOccasion = useCallback(async (id: string) => {
    await db.occasions.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("occasions", id);
    setOccasions(prev => prev.filter(o => o.id !== id));
  }, []);

  // Cascade delete: removes the occasion plus its expenses and prepayments.
  const deleteOccasionWithData = useCallback(async (id: string) => {
    const now = Date.now();
    const expenses = await db.occasionExpenses.where("occasionId").equals(id).toArray();
    for (const expense of expenses) {
      await db.occasionExpenses.update(expense.id, { deletedAt: now, updatedAt: now });
      await queueDelete("occasionExpenses", expense.id);
    }

    const prepayments = await db.prepayments.where("occasionId").equals(id).toArray();
    for (const prepayment of prepayments) {
      await db.prepayments.update(prepayment.id, { deletedAt: now, updatedAt: now });
      await queueDelete("prepayments", prepayment.id);
    }

    await db.occasions.update(id, { deletedAt: now, updatedAt: now });
    await queueDelete("occasions", id);
    setOccasions(prev => prev.filter(o => o.id !== id));
  }, []);

  return { occasions, loading, addOccasion, updateOccasion, deleteOccasion, deleteOccasionWithData };
}

// Occasion Expense hooks
export function useOccasionExpenses(occasionId?: string) {
  const [expenses, setExpenses] = useState<OccasionExpense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      let query = db.occasionExpenses.where("deletedAt").equals(0);
      if (occasionId) {
        query = query.filter(e => e.occasionId === occasionId);
      }
      const data = await query.reverse().sortBy("date");
      setExpenses(data);
      setLoading(false);
    };
    load();
  }, [occasionId]);

  const addExpense = useCallback(async (expense: Omit<OccasionExpense, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newExpense: OccasionExpense = {
      ...expense,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.occasionExpenses.add(newExpense);
    await queueCreate("occasionExpenses", newExpense.id, newExpense as unknown as Record<string, unknown>);
    setExpenses(prev => [newExpense, ...prev]);
    return newExpense;
  }, []);

  const updateExpense = useCallback(async (id: string, updates: Partial<OccasionExpense>) => {
    await db.occasionExpenses.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("occasionExpenses", id, updates as unknown as Record<string, unknown>);
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updates, updatedAt: Date.now() } : e));
  }, []);

  const deleteExpense = useCallback(async (id: string) => {
    await db.occasionExpenses.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("occasionExpenses", id);
    setExpenses(prev => prev.filter(e => e.id !== id));
  }, []);

  return { expenses, loading, addExpense, updateExpense, deleteExpense };
}

// Prepayment hooks
export function usePrepayments(occasionId?: string) {
  const [prepayments, setPrepayments] = useState<Prepayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      let query = db.prepayments.where("deletedAt").equals(0);
      if (occasionId) {
        query = query.filter(p => p.occasionId === occasionId);
      }
      const data = await query.reverse().sortBy("date");
      setPrepayments(data);
      setLoading(false);
    };
    load();
  }, [occasionId]);

  const addPrepayment = useCallback(async (prepayment: Omit<Prepayment, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newPrepayment: Prepayment = {
      ...prepayment,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.prepayments.add(newPrepayment);
    await queueCreate("prepayments", newPrepayment.id, newPrepayment as unknown as Record<string, unknown>);
    setPrepayments(prev => [newPrepayment, ...prev]);
    return newPrepayment;
  }, []);

  const updatePrepayment = useCallback(async (id: string, updates: Partial<Prepayment>) => {
    await db.prepayments.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("prepayments", id, updates as unknown as Record<string, unknown>);
    setPrepayments(prev => prev.map(p => p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p));
  }, []);

  const deletePrepayment = useCallback(async (id: string) => {
    await db.prepayments.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("prepayments", id);
    setPrepayments(prev => prev.filter(p => p.id !== id));
  }, []);

  return { prepayments, loading, addPrepayment, updatePrepayment, deletePrepayment };
}

// Pocket Inventory hooks
export function usePocketInventory() {
  const [pocket, setPocket] = useState<PocketInventory>({} as PocketInventory);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.pocketInventory.toArray();
      const pocketMap: PocketInventory = {} as PocketInventory;
      for (const d of DENOMINATIONS) {
        pocketMap[d] = data.find(p => p.denomination === d)?.count || 0;
      }
      setPocket(pocketMap);
      setLoading(false);
    };
    load();
  }, []);

  const updateDenomination = useCallback(async (denomination: number, count: number) => {
    const value = Math.max(0, count);
    await db.pocketInventory.put({ denomination: denomination as DenominationKey, count: value });
    await queueUpdate("pocketInventory", String(denomination), { denomination, count: value } as unknown as Record<string, unknown>);
    setPocket(prev => ({ ...prev, [denomination]: value }));
  }, []);

  const setPocketInventory = useCallback(async (newPocket: PocketInventory) => {
    await db.pocketInventory.bulkPut(
      Object.entries(newPocket).map(([denomination, count]) => ({
        denomination: Number(denomination) as DenominationKey,
        count
      }))
    );
    await queueUpdate("pocketInventory", "all", newPocket as unknown as Record<string, unknown>);
    setPocket(newPocket);
  }, []);

  const total = Object.entries(pocket).reduce((sum, [denom, count]) => sum + Number(denom) * count, 0);

  return { pocket, loading, total, updateDenomination, setPocketInventory };
}

// Asset hooks (Feature 2)
export function useAssets() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.assets.where("deletedAt").equals(0).toArray();
      // Sort by type then name
      data.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
      setAssets(data);
      setLoading(false);
    };
    load();
  }, []);

  const addAsset = useCallback(async (asset: Omit<Asset, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => {
    const newAsset: Asset = {
      ...asset,
      id: generateId(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      syncedAt: 0,
      deletedAt: 0
    };
    await db.assets.add(newAsset);
    await queueCreate("assets", newAsset.id, newAsset as unknown as Record<string, unknown>);
    setAssets(prev => [...prev, newAsset].sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)));
    return newAsset;
  }, []);

  const updateAsset = useCallback(async (id: string, updates: Partial<Asset>) => {
    await db.assets.update(id, { ...updates, updatedAt: Date.now() });
    await queueUpdate("assets", id, updates as unknown as Record<string, unknown>);
    setAssets(prev => prev.map(a => a.id === id ? { ...a, ...updates, updatedAt: Date.now() } : a));
  }, []);

  const deleteAsset = useCallback(async (id: string) => {
    await db.assets.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
    await queueDelete("assets", id);
    setAssets(prev => prev.filter(a => a.id !== id));
  }, []);

  const totalValue = assets.reduce((sum, a) => sum + a.value, 0);

  return { assets, loading, totalValue, addAsset, updateAsset, deleteAsset };
}

// Settings hooks
export function useSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.settings.toArray();
      const map: Record<string, string> = {};
      for (const s of data) map[s.key] = s.value;
      setSettings(map);
      setLoading(false);
    };
    load();
  }, []);

  const getSetting = useCallback((key: string): string | undefined => {
    return settings[key];
  }, [settings]);

  const setSetting = useCallback(async (key: string, value: string) => {
    await db.settings.put({ key, value, updatedAt: Date.now() });
    await queueUpdate("settings", key, { key, value } as unknown as Record<string, unknown>);
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  return { settings, loading, getSetting, setSetting };
}

// Sync Queue hooks
export function useSyncQueue() {
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await db.syncQueue.orderBy("createdAt").toArray();
      setQueue(data);
      setLoading(false);
    };
    load();
  }, []);

  const retryFailed = useCallback(async () => {
    const failed = await db.syncQueue.where("retries").above(0).toArray();
    for (const item of failed) {
      await db.syncQueue.update(item.id!, { retries: 0 });
    }
    setQueue(prev => prev.map(item => item.retries > 0 ? { ...item, retries: 0 } : item));
  }, []);

  return { queue, loading, retryFailed };
}
