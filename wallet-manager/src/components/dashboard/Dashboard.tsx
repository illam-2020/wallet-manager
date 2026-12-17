import { useState, useMemo } from 'react';
import { cn, formatCurrency, formatRelativeTime } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { StatsCard } from './StatsCard';
import { TransactionList } from './TransactionList';
import { PocketView } from '../wallet/PocketView';
import { TransactionForm } from '../wallet/TransactionForm';
import { SettleUp } from '../split/SettleUp';
import { NetWorthCard } from './NetWorthCard';
import { calculateNetBalances, calculateSettlements } from '../../lib/split-calculations';
import type { Settlement } from '../../types';
import type { Transaction, Friend, Occasion, OccasionExpense, Prepayment, PocketInventory, FriendBalance } from '../../types';
import { CATEGORIES } from '../../types';

interface DashboardProps {
  transactions: Transaction[];
  friends: Friend[];
  occasions: Occasion[];
  occasionExpenses: OccasionExpense[];
  prepayments: Prepayment[];
  pocket: PocketInventory;
  totalCash: number;
  assetsTotal: number;
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateDenomination: (denomination: number, count: number) => void;
  onSettle: (settlement: Settlement, paymentMethod: 'CASH' | 'BANK' | 'CARD' | 'ONLINE', denominations?: PocketInventory) => void;
}

export function Dashboard({
  transactions,
  friends,
  occasions,
  occasionExpenses,
  prepayments,
  pocket,
  totalCash,
  assetsTotal,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onUpdateDenomination,
  onSettle
}: DashboardProps) {
  const [showAddTx, setShowAddTx] = useState(false);
  const [showSettle, setShowSettle] = useState(false);

  // Calculate stats
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyTransactions = transactions.filter(t => t.date.startsWith(currentMonth));
  const monthlyIncome = monthlyTransactions.filter(t => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0);
  const monthlyExpense = monthlyTransactions.filter(t => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0);
  const netFlow = monthlyIncome - monthlyExpense;

  // Calculate split balances
  const netBalances = useMemo(
    () => calculateNetBalances(occasions, friends, occasionExpenses, prepayments, transactions),
    [occasions, friends, occasionExpenses, prepayments, transactions]
  );
  
  const settlements = useMemo(
    () => calculateSettlements(netBalances),
    [netBalances]
  );

  const totalOwed = netBalances.filter(b => b.totalOwed < 0).reduce((sum, b) => sum + Math.abs(b.totalOwed), 0);
  const totalOwe = netBalances.filter(b => b.totalOwed > 0).reduce((sum, b) => sum + b.totalOwed, 0);

  // Recent transactions (last 5)
  const recentTransactions = transactions.slice(0, 5);

  return (
    <div className="space-y-5 pb-24">
      {/* Net Worth Card */}
      <NetWorthCard
        pocket={pocket}
        totalCash={totalCash}
        assetsTotal={assetsTotal}
        friendBalances={netBalances}
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatsCard
          title="Cash in Pocket"
          value={totalCash}
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          color="primary"
        />
        <StatsCard
          title="This Month"
          value={netFlow}
          trend={{ value: netFlow, label: monthlyIncome > monthlyExpense ? 'surplus' : 'deficit' }}
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
          color={netFlow >= 0 ? 'green' : 'red'}
        />
        <StatsCard
          title="Friends Owe You"
          value={totalOwed}
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>}
          color="green"
        />
        <StatsCard
          title="You Owe Friends"
          value={totalOwe}
          icon={<svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
          color="red"
        />
      </div>

      {/* Pocket View */}
      <PocketView
        pocket={pocket}
        total={totalCash}
        onUpdateDenomination={onUpdateDenomination}
      />

      {/* Split Summary */}
      {settlements.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                Split & Settle
              </CardTitle>
              <Badge variant="primary">{settlements.length} pending</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {settlements.slice(0, 3).map(settlement => {
                const from = settlement.from === 'USER' ? null : friends.find(f => f.id === settlement.from);
                const to = settlement.to === 'USER' ? null : friends.find(f => f.id === settlement.to);
                const fromName = settlement.from === 'USER' ? 'You' : from?.name || settlement.from;
                const toName = settlement.to === 'USER' ? 'You' : to?.name || settlement.to;
                return (
                  <div key={settlement.from + settlement.to} className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <Avatar name={fromName} src={from?.avatarUrl} size="sm" />
                      <div>
                        <p className="text-sm font-medium text-surface-900">{fromName}</p>
                        <p className="text-xs text-surface-500">pays {toName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-primary-600">{formatCurrency(settlement.amount)}</span>
                      <Button variant="ghost" size="sm" onClick={() => setShowSettle(true)}>
                        Settle
                      </Button>
                    </div>
                  </div>
                );
              })}
              {settlements.length > 3 && (
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setShowSettle(true)}>
                  View all {settlements.length} settlements
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Transactions */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-surface-900">Recent Transactions</h2>
        <Button variant="ghost" size="sm" onClick={() => setShowAddTx(true)}>
          Add
        </Button>
      </div>

      <TransactionList
        transactions={recentTransactions}
        friends={friends}
        occasions={occasions}
        pocket={pocket}
        onAddTransaction={() => setShowAddTx(true)}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
      />

      {/* Add Transaction (self-contained overlay) */}
      <TransactionForm
        pocket={pocket}
        friends={friends}
        occasions={occasions}
        onSubmit={onAddTransaction}
        onClose={() => setShowAddTx(false)}
        isOpen={showAddTx}
      />

      {/* Settle Up Sheet */}
      <SettleUp
        settlements={settlements}
        friends={friends}
        pocket={pocket}
        onSettle={onSettle}
        onClose={() => setShowSettle(false)}
        isOpen={showSettle}
      />
    </div>
  );
}
