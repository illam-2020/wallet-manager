import { useState } from 'react';
import { cn, formatCurrency, formatRelativeTime } from '../../lib/utils';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { TransactionForm } from '../wallet/TransactionForm';
import type { Transaction, Friend, Occasion, PocketInventory } from '../../types';
import { CATEGORIES } from '../../types';

interface TransactionListProps {
  transactions: Transaction[];
  friends: Friend[];
  occasions: Occasion[];
  pocket: PocketInventory;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  Badminton: '🏸',
  Outing: '🎪',
  Food: '🍽️',
  Transport: '🚌',
  Bills: '📄',
  Gifts: '🎁',
  Personal: '👤',
  'Friend Repayment': '🤝',
  Other: '📦'
};

const PAYMENT_ICONS: Record<string, string> = {
  CASH: '💵',
  BANK: '🏦',
  CARD: '💳',
  ONLINE: '🌐'
};

export function TransactionList({ 
  transactions, 
  friends, 
  occasions, 
  pocket, 
  onAddTransaction, 
  onEditTransaction, 
  onDeleteTransaction 
}: TransactionListProps) {
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);

  const friendMap = new Map(friends.map(f => [f.id, f]));
  const occasionMap = new Map(occasions.map(o => [o.id, o]));

  const groupedTransactions = transactions.reduce((acc, tx) => {
    const dateKey = tx.date.split('T')[0];
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(tx);
    return acc;
  }, {} as Record<string, Transaction[]>);

  const sortedDates = Object.keys(groupedTransactions).sort().reverse();

  return (
    <div className="space-y-5">
      {/* Add Transaction Button */}
      <Button onClick={onAddTransaction} className="w-full">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Add Transaction
      </Button>

      {/* Transaction Groups by Date */}
      {sortedDates.map(date => (
        <div key={date} className="space-y-3">
          <h3 className="text-sm font-semibold text-surface-500 uppercase tracking-wider px-1">
            {formatRelativeTime(date + 'T00:00:00')}
          </h3>
          {groupedTransactions[date].map(tx => (
            <TransactionItem
              key={tx.id}
              transaction={tx}
              friend={tx.friendId ? friendMap.get(tx.friendId) : null}
              occasion={tx.occasionId ? occasionMap.get(tx.occasionId) : null}
              onEdit={() => setEditingTx(tx)}
              onDelete={() => setPendingDelete(tx)}
            />
          ))}
        </div>
      ))}

      {transactions.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <svg className="w-16 h-16 mx-auto text-surface-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <h3 className="text-lg font-medium text-surface-900">No transactions yet</h3>
            <p className="text-surface-500 mt-1">Add your first income or expense to get started</p>
            <Button onClick={onAddTransaction} className="mt-4" size="sm">
              Add Transaction
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Edit Transaction (self-contained overlay) */}
      {editingTx && (
        <TransactionForm
          transaction={editingTx}
          pocket={pocket}
          friends={friends}
          occasions={occasions}
          onSubmit={tx => onEditTransaction({ ...editingTx, ...tx })}
          onClose={() => setEditingTx(null)}
          isOpen={!!editingTx}
        />
      )}

      {/* Delete confirmation */}
      <Sheet
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete transaction?"
        description={pendingDelete
          ? `${pendingDelete.type === 'INCOME' ? 'Income' : 'Expense'} of ${formatCurrency(pendingDelete.amount)} · ${pendingDelete.note || pendingDelete.category}`
          : undefined}
        maxHeight="50vh"
      >
        {pendingDelete && (
          <div className="space-y-4">
            <p className="text-sm text-surface-600">
              This removes it from your history and analytics.
              {pendingDelete.paymentMethod === 'CASH' && pendingDelete.type === 'EXPENSE' &&
                ' The notes you paid will go back into your pocket.'}
              {pendingDelete.paymentMethod === 'CASH' && pendingDelete.type === 'INCOME' &&
                ' The notes received will be removed from your pocket.'}
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setPendingDelete(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => {
                  onDeleteTransaction(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function TransactionItem({ 
  transaction, 
  friend, 
  occasion, 
  onEdit, 
  onDelete 
}: { 
  transaction: Transaction; 
  friend: Friend | null | undefined; 
  occasion: Occasion | null | undefined; 
  onEdit: () => void; 
  onDelete: () => void; 
}) {
  const isIncome = transaction.type === 'INCOME';
  const categoryIcon = CATEGORY_ICONS[transaction.category] || '📦';
  const paymentIcon = PAYMENT_ICONS[transaction.paymentMethod] || '💵';

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-4">
        <div className="flex items-center gap-3">
          {/* Category Icon */}
          <div className="w-10 h-10 rounded-xl bg-surface-100 flex items-center justify-center text-xl">
            {categoryIcon}
          </div>
          
          {/* Details */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p className="font-medium text-surface-900 truncate pr-2">{transaction.note || transaction.category}</p>
              <span className={cn('font-mono font-semibold', isIncome ? 'text-green-600' : 'text-red-600')}>
                {isIncome ? '+' : '-'}{formatCurrency(transaction.amount)}
              </span>
            </div>
            
            <div className="flex items-center gap-3 mt-1.5 text-sm text-surface-500">
              <span className="flex items-center gap-1">{paymentIcon} {transaction.paymentMethod}</span>
              {friend && (
                <span className="flex items-center gap-1">
                  <Avatar name={friend.name} src={friend.avatarUrl} size="xs" />
                  {friend.name}
                </span>
              )}
              {occasion && (
                <span className="flex items-center gap-1 text-primary-600">📍 {occasion.title}</span>
              )}
            </div>
            
            {transaction.denominations && Object.keys(transaction.denominations).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {Object.entries(transaction.denominations)
                  .sort(([a], [b]) => Number(b) - Number(a))
                  .map(([denom, count]) => (
                    <span key={denom} className="px-1.5 py-0.5 text-xs rounded bg-surface-100 font-mono text-surface-600">
                      {count}×{denom}
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
      
      <div className="px-4 py-2 bg-surface-50 border-t border-surface-100 flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </Button>
        <Button variant="ghost" size="sm" onClick={onDelete} className="text-red-600 hover:bg-red-50">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </Button>
      </div>
    </Card>
  );
}