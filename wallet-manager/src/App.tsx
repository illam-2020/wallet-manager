import { useState, useEffect, useCallback } from "react";
import { cn, formatCurrency } from "./lib/utils";
import type { Settlement, PocketInventory, Transaction, OccasionExpense, Prepayment } from "./types";
import { calculateDenominationTotal, calculateIncomeBreakdown, calculateOptimalPayment, applyIncomeToPocket, applyExpenseToPocket } from "./lib/denomination";
import { db, initializePocketInventory, initializeSettings } from "./lib/db";
import { startSyncLoop, stopSyncLoop, setSpreadsheetId } from "./lib/sync-engine";
import {
  useTransactions,
  useFriends,
  useOccasions,
  useOccasionExpenses,
  usePrepayments,
  usePocketInventory,
  useAssets
} from "./hooks/useDexie";
import { useSync } from "./hooks/useSync";
import { useToast } from "./hooks/useToast";
import { Dashboard } from "./components/dashboard/Dashboard";
import { PocketView } from "./components/wallet/PocketView";
import { SplitHub } from "./components/split/SplitHub";
import { Analytics } from "./components/analytics/Analytics";
import { FinancialOverview } from "./components/analytics/FinancialOverview";
import { AssetList } from "./components/assets/AssetList";
import { Settings } from "./components/settings/Settings";
import { ToastContainer } from "./components/ui/Toast";
import {
  Home, 
  Wallet, 
  Users, 
  BarChart3, 
  Settings as SettingsIcon,
  Menu,
  FileText,
  Landmark,
  type LucideIcon
} from "lucide-react";

type ViewMode = "dashboard" | "pocket" | "split" | "analytics" | "financial-overview" | "assets" | "settings";

const NAV_ITEMS: { id: ViewMode; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "pocket", label: "Pocket", icon: Wallet },
  { id: "split", label: "Split", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "financial-overview", label: "Reports", icon: FileText },
  { id: "assets", label: "Assets", icon: Landmark },
  { id: "settings", label: "Settings", icon: SettingsIcon }
];

type TransactionInput = Omit<Transaction, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">;

/**
 * Physically move cash into/out of the pocket for a transaction.
 * Income adds the notes received; a cash expense removes the notes handed over
 * and adds any change back. Returns the resulting pocket plus the notes that
 * actually moved (stored on the transaction so it can be reversed later).
 */
function applyCashMovement(
  pocket: PocketInventory,
  tx: TransactionInput
): { pocket: PocketInventory; denominations?: PocketInventory } {
  if (tx.paymentMethod !== "CASH") return { pocket };

  const hasBreakdown = !!tx.denominations && Object.keys(tx.denominations).length > 0;

  if (tx.type === "INCOME") {
    const received = hasBreakdown
      ? tx.denominations!
      : calculateIncomeBreakdown(tx.amount).denominations;
    return { pocket: applyIncomeToPocket(pocket, received), denominations: received };
  }

  let give: PocketInventory;
  let receive: PocketInventory;
  if (hasBreakdown) {
    give = tx.denominations!;
    const overpay = Math.max(0, calculateDenominationTotal(give) - Math.round(tx.amount));
    receive = overpay > 0 ? calculateIncomeBreakdown(overpay).denominations : {};
  } else {
    const payment = calculateOptimalPayment(tx.amount, pocket);
    give = payment.give;
    receive = payment.receive;
  }

  // Nothing could be paid from the current pocket - leave the wallet untouched.
  if (Object.keys(give).length === 0) return { pocket };

  return { pocket: applyExpenseToPocket(pocket, give, receive), denominations: give };
}

/**
 * Undo the pocket effect of a saved cash transaction (used when editing or
 * deleting it). Counts are clamped at zero so a later audit/spend can never
 * produce negative notes.
 */
function revertCashMovement(pocket: PocketInventory, tx: Transaction): PocketInventory {
  if (tx.paymentMethod !== "CASH" || !tx.denominations || Object.keys(tx.denominations).length === 0) {
    return pocket;
  }

  if (tx.type === "INCOME") {
    // Take back the notes that were added when the income was recorded.
    return applyExpenseToPocket(pocket, tx.denominations, {});
  }

  // Expense: notes were handed over and change came back. Reverse both.
  const overpay = Math.max(0, calculateDenominationTotal(tx.denominations) - Math.round(tx.amount));
  const change = overpay > 0 ? calculateIncomeBreakdown(overpay).denominations : {};
  return applyExpenseToPocket(pocket, change, tx.denominations);
}

export default function App() {
  const [view, setView] = useState<ViewMode>("dashboard");
  const [isInitialized, setIsInitialized] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Hooks
  const { 
    transactions, 
    loading: txLoading,
    addTransaction, 
    updateTransaction, 
    deleteTransaction 
  } = useTransactions();
  
  const { 
    friends, 
    loading: friendsLoading,
    addFriend, 
    updateFriend, 
    deleteFriend 
  } = useFriends();
  
  const { 
    occasions, 
    loading: occasionsLoading,
    addOccasion, 
    updateOccasion, 
    deleteOccasionWithData 
  } = useOccasions();
  
  const { 
    expenses: occasionExpenses, 
    loading: expensesLoading,
    addExpense,
    updateExpense,
    deleteExpense
  } = useOccasionExpenses();
  
  const { 
    prepayments, 
    loading: prepaymentsLoading,
    addPrepayment
  } = usePrepayments();
  
  const { 
    pocket, 
    total: totalCash,
    loading: pocketLoading,
    updateDenomination,
    setPocketInventory
  } = usePocketInventory();

  const { assets, totalValue: assetsTotal, addAsset, updateAsset, deleteAsset } = useAssets();

  const { isSyncing } = useSync();
  const { toasts, hideToast, success, error: toastError } = useToast();

  // Initialize DB and sync
  useEffect(() => {
    const init = async () => {
      await initializePocketInventory();
      await initializeSettings();

      // Restore the saved Google Sheet id so background sync can run.
      const storedId = await db.settings.get("spreadsheetId");
      if (storedId?.value) {
        setSpreadsheetId(storedId.value);
        startSyncLoop();
      }

      setIsInitialized(true);
    };
    init();

    return () => {
      stopSyncLoop();
    };
  }, []);

  // Handle denomination updates from pocket audit
  const handleAuditSave = useCallback((newPocket: Record<number, number>) => {
    setPocketInventory(newPocket);
  }, [setPocketInventory]);

  // Add a transaction and mirror the cash movement into the physical pocket.
  const handleAddTransaction = useCallback(async (tx: TransactionInput) => {
    const movement = applyCashMovement(pocket, tx);
    if (movement.denominations) {
      await setPocketInventory(movement.pocket);
    }

    return addTransaction({
      ...tx,
      denominations: tx.paymentMethod === "CASH" ? movement.denominations : tx.denominations
    });
  }, [addTransaction, pocket, setPocketInventory]);

  // Edit a transaction: undo the old cash movement first, then apply the new
  // one, so changing the amount/type/method keeps the pocket truthful.
  const handleUpdateTransaction = useCallback(async (tx: Transaction) => {
    const previous = transactions.find(t => t.id === tx.id);
    const base = previous ? revertCashMovement(pocket, previous) : pocket;
    const movement = applyCashMovement(base, tx);

    if (previous?.paymentMethod === "CASH" || tx.paymentMethod === "CASH") {
      await setPocketInventory(movement.pocket);
    }

    await updateTransaction(tx.id, {
      ...tx,
      denominations: tx.paymentMethod === "CASH" ? movement.denominations : undefined,
      syncedAt: 0
    });
  }, [transactions, pocket, setPocketInventory, updateTransaction]);

  // Delete a transaction and put its cash back (or remove what it added).
  const handleDeleteTransaction = useCallback(async (id: string) => {
    const previous = transactions.find(t => t.id === id);
    if (previous?.paymentMethod === "CASH") {
      await setPocketInventory(revertCashMovement(pocket, previous));
    }
    await deleteTransaction(id);
  }, [transactions, pocket, setPocketInventory, deleteTransaction]);

  // Add an occasion expense. When the user paid in cash, optionally take the
  // money out of the physical pocket so the wallet stays truthful.
  const handleAddExpense = useCallback(async (
    expense: Omit<OccasionExpense, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">,
    deductFromPocket = false
  ) => {
    await addExpense(expense);

    if (deductFromPocket && expense.paidBy === "USER") {
      const payment = calculateOptimalPayment(expense.amount, pocket);
      if (Object.keys(payment.give).length > 0) {
        await setPocketInventory(applyExpenseToPocket(pocket, payment.give, payment.receive));
        success(`Paid ${formatCurrency(expense.amount)} from your pocket`);
      } else {
        toastError("Not enough cash in your pocket - update it with an audit");
      }
    }
  }, [addExpense, pocket, setPocketInventory, success, toastError]);

  // Record a friend's prepayment. Cash received can be added to the pocket.
  const handleAddPrepayment = useCallback(async (
    prepayment: Omit<Prepayment, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">,
    receivedInCash = false
  ) => {
    await addPrepayment(prepayment);
    if (receivedInCash) {
      const received = calculateIncomeBreakdown(prepayment.amount).denominations;
      await setPocketInventory(applyIncomeToPocket(pocket, received));
      success(`Received ${formatCurrency(prepayment.amount)} in cash`);
    }
  }, [addPrepayment, pocket, setPocketInventory, success]);

  // Record prepayments from several friends at once (bulk entry).
  const handleAddPrepaymentsBulk = useCallback(async (
    list: Omit<Prepayment, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">[],
    receivedInCash = false
  ) => {
    if (list.length === 0) return;
    for (const prepayment of list) {
      await addPrepayment(prepayment);
    }
    if (receivedInCash) {
      const total = list.reduce((sum, p) => sum + p.amount, 0);
      const received = calculateIncomeBreakdown(total).denominations;
      await setPocketInventory(applyIncomeToPocket(pocket, received));
      success(`Received ${formatCurrency(total)} in cash`);
    }
  }, [addPrepayment, pocket, setPocketInventory, success]);

  // Record a settlement: creates a "Friend Repayment" transaction (which also
  // updates the physical pocket when paid in cash).
  const handleSettle = useCallback(async (
    settlement: Settlement,
    paymentMethod: "CASH" | "BANK" | "CARD" | "ONLINE",
    denominations?: PocketInventory
  ) => {
    const friendId = settlement.from === "USER" ? settlement.to : settlement.from;
    const isReceiving = settlement.to === "USER";
    const friend = friends.find(f => f.id === friendId);

    try {
      await handleAddTransaction({
        date: new Date().toISOString(),
        type: isReceiving ? "INCOME" : "EXPENSE",
        amount: settlement.amount,
        category: "Friend Repayment",
        paymentMethod,
        friendId,
        note: `Settlement with ${friend?.name || "friend"}`,
        denominations: paymentMethod === "CASH" ? denominations : undefined
      });

      success(`Settled ${formatCurrency(settlement.amount)} with ${friend?.name || "friend"}`);
    } catch {
      toastError("Could not record the settlement");
    }
  }, [handleAddTransaction, friends, success, toastError]);

  const isLoading = txLoading || friendsLoading || occasionsLoading || expensesLoading || prepaymentsLoading || pocketLoading;

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-primary-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-surface-600">Loading LKR Wallet...</p>
        </div>
      </div>
    );
  }

  const renderView = () => {
    switch (view) {
      case "dashboard":
        return (
          <Dashboard
            transactions={transactions}
            friends={friends}
            occasions={occasions}
            occasionExpenses={occasionExpenses}
            prepayments={prepayments}
            pocket={pocket}
            totalCash={totalCash}
            assetsTotal={assetsTotal}
            onAddTransaction={handleAddTransaction}
            onEditTransaction={handleUpdateTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onUpdateDenomination={updateDenomination}
            onSettle={handleSettle}
          />
        );
      case "pocket":
        return (
          <div className="p-5 pb-24 space-y-5">
            <h1 className="text-xl font-bold text-surface-900">My Pocket</h1>
            <PocketView
              pocket={pocket}
              total={totalCash}
              onUpdateDenomination={updateDenomination}
            />
          </div>
        );
      case "split":
        return (
          <SplitHub
            friends={friends}
            occasions={occasions}
            occasionExpenses={occasionExpenses}
            prepayments={prepayments}
            transactions={transactions}
            pocket={pocket}
            onAddFriend={addFriend}
            onEditFriend={updateFriend}
            onDeleteFriend={deleteFriend}
            onAddOccasion={addOccasion}
            onEditOccasion={updateOccasion}
            onDeleteOccasion={deleteOccasionWithData}
            onAddExpense={handleAddExpense}
            onEditExpense={updateExpense}
            onDeleteExpense={deleteExpense}
            onAddPrepayment={handleAddPrepayment}
            onAddPrepaymentsBulk={handleAddPrepaymentsBulk}
            onSettle={handleSettle}
          />
        );
      case "analytics":
        return (
          <div className="p-5 pb-24">
            <h1 className="text-xl font-bold text-surface-900 mb-5">Analytics</h1>
            <Analytics
              transactions={transactions}
              occasions={occasions}
              friends={friends}
            />
          </div>
        );
      case "financial-overview":
        return (
          <div className="p-5 pb-24">
            <h1 className="text-xl font-bold text-surface-900 mb-5">Financial Overview</h1>
            <FinancialOverview
              transactions={transactions}
              occasions={occasions}
              friends={friends}
              occasionExpenses={occasionExpenses}
              prepayments={prepayments}
            />
          </div>
        );
      case "assets":
        return (
          <div className="p-5 pb-24 space-y-4">
            <h1 className="text-xl font-bold text-surface-900">Assets</h1>
            <AssetList
              assets={assets}
              totalValue={assetsTotal}
              onAddAsset={addAsset}
              onEditAsset={(asset) => {
                const { id, ...updates } = asset;
                updateAsset(id, updates);
              }}
              onDeleteAsset={deleteAsset}
            />
          </div>
        );
      case "settings":
        return (
          <div className="p-5 pb-24">
            <h1 className="text-xl font-bold text-surface-900 mb-5">Settings</h1>
            <Settings
              pocket={pocket}
              onAudit={handleAuditSave}
            />
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-surface-50 safe-top safe-bottom">
      {/* Main Content */}
      <main className="pb-20">
        {renderView()}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-surface-200 z-40 safe-bottom">
        <div className="grid grid-cols-7 gap-0.5 px-1 py-2">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={cn(
                  "flex flex-col items-center gap-1 px-1 py-2 rounded-xl transition-all",
                  isActive
                    ? "bg-primary-50 text-primary-600"
                    : "text-surface-500 active:text-surface-700"
                )}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon className={cn("w-6 h-6", isActive && "fill-current")} strokeWidth={2.5} />
                <span className="text-[10px] font-medium truncate w-full text-center">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sync Status Indicator */}
      {isSyncing && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-full shadow-lg">
            <svg className="animate-spin w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={3} />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-sm font-medium">Syncing...</span>
          </div>
        </div>
      )}

      {/* Toasts */}
      <ToastContainer toasts={toasts} onClose={hideToast} />

      {/* Offline Banner */}
      {!navigator.onLine && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-amber-600 text-white text-center py-2 text-sm">
          You're offline. Changes will sync when reconnected.
        </div>
      )}
    </div>
  );
}
