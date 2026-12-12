import { useState } from 'react';
import { cn, formatCurrency, formatRelativeTime } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar, AvatarGroup } from '../ui/Avatar';
import { Sheet } from '../ui/Sheet';
import type { Occasion, Friend, OccasionExpense, Prepayment } from '../../types';
import { calculateOccasionBalances } from '../../lib/split-calculations';

interface OccasionCardProps {
  occasion: Occasion;
  friends: Friend[];
  expenses: OccasionExpense[];
  prepayments: Prepayment[];
  onCancel?: (occasion: Occasion) => void;
  onAddExpense: (occasion: Occasion) => void;
  onAddPrepayment: (occasion: Occasion) => void;
  onSettle: (occasion: Occasion) => void;
}

export function OccasionCard({ occasion, friends, expenses, prepayments, onAddExpense, onAddPrepayment, onSettle }: OccasionCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const balances = calculateOccasionBalances(occasion, friends, expenses, prepayments);
  const userBalance = balances.find(b => b.friendId === 'USER') || { totalOwed: 0 };
  
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalPrepayments = prepayments.reduce((sum, p) => sum + p.amount, 0);
  const memberNames = occasion.memberIds
    .map(id => friends.find(f => f.id === id)?.name)
    .filter((n): n is string => !!n);
  const memberAvatars = occasion.memberIds
    .map(id => friends.find(f => f.id === id))
    .filter((f): f is Friend => !!f);

  return (
    <Card className="group">
      <CardContent className="p-4">
        {/* Header */}
        <button
          type="button"
          onClick={() => setShowDetails(true)}
          className="w-full flex items-start justify-between gap-3 mb-3 text-left"
        >
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-surface-900 truncate">{occasion.title}</h3>
            <p className="text-sm text-surface-500 mt-0.5">{formatRelativeTime(occasion.date)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={userBalance.totalOwed > 0 ? 'success' : userBalance.totalOwed < 0 ? 'danger' : 'default'}>
              {userBalance.totalOwed > 0 ? '+' : ''}{formatCurrency(userBalance.totalOwed)}
            </Badge>
          </div>
        </button>

        {/* Members */}
        <div className="mb-3">
          <AvatarGroup 
            max={4} 
            size="sm" 
            avatars={memberAvatars.map(f => ({ name: f.name, src: f.avatarUrl }))}
          />
          <p className="text-xs text-surface-500 mt-1 truncate">{memberNames.join(', ')}</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3 mb-3 p-3 bg-surface-50 rounded-xl">
          <div className="text-center">
            <p className="text-2xl font-bold text-surface-900">{formatCurrency(totalExpenses)}</p>
            <p className="text-xs text-surface-500">Total Expenses</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-600">{formatCurrency(totalPrepayments)}</p>
            <p className="text-xs text-surface-500">Prepayments</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-surface-900">{expenses.length}</p>
            <p className="text-xs text-surface-500">Transactions</p>
          </div>
        </div>

        {/* Quick Balance Preview */}
        <div className="mb-3">
          {balances.filter(b => b.friendId !== 'USER').map(balance => {
            const friend = friends.find(f => f.id === balance.friendId);
            if (!friend) return null;
            const owes = balance.totalOwed;
            return (
              <div key={balance.friendId} className="flex items-center justify-between text-sm">
                <span className="text-surface-700">{friend.name}</span>
                <span className={cn('font-mono font-medium', owes > 0 ? 'text-green-600' : owes < 0 ? 'text-red-600' : 'text-surface-500')}>
                  {owes > 0 ? '+' : ''}{formatCurrency(owes)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="flex-1" onClick={() => onAddExpense(occasion)}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Expense
          </Button>
          <Button variant="ghost" size="sm" className="flex-1" onClick={() => onAddPrepayment(occasion)}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            Prepaid
          </Button>
          <Button variant="primary" size="sm" className="flex-1" onClick={() => onSettle(occasion)}>
            Settle Up
          </Button>
        </div>

        {/* Detail Sheet */}
        <Sheet
          open={showDetails}
          onClose={() => setShowDetails(false)}
          title={occasion.title}
          description={`${memberNames.length} members · ${expenses.length} expenses`}
          maxHeight="90vh"
        >
          <OccasionDetail
            occasion={occasion}
            friends={friends}
            expenses={expenses}
            prepayments={prepayments}
            onClose={() => setShowDetails(false)}
            onAddExpense={() => { setShowDetails(false); onAddExpense(occasion); }}
            onAddPrepayment={() => { setShowDetails(false); onAddPrepayment(occasion); }}
            onSettle={() => { setShowDetails(false); onSettle(occasion); }}
          />
        </Sheet>
      </CardContent>
    </Card>
  );
}

function OccasionDetail({
  occasion,
  friends,
  expenses,
  prepayments,
  onClose,
  onAddExpense,
  onAddPrepayment,
  onSettle
}: {
  occasion: Occasion;
  friends: Friend[];
  expenses: OccasionExpense[];
  prepayments: Prepayment[];
  onClose: () => void;
  onAddExpense: () => void;
  onAddPrepayment: () => void;
  onSettle: () => void;
}) {
  const balances = calculateOccasionBalances(occasion, friends, expenses, prepayments);
  const userBalance = balances.find(b => b.friendId === 'USER') || { totalOwed: 0 };

  return (
    <div className="space-y-5">
      {/* Summary Card */}
      <Card className={cn('border-0', userBalance.totalOwed > 0 ? 'bg-green-50 border-green-200' : userBalance.totalOwed < 0 ? 'bg-red-50 border-red-200' : 'bg-surface-50')}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-surface-500">Your Net Balance</p>
              <p className={cn('text-3xl font-bold mt-1', userBalance.totalOwed > 0 ? 'text-green-600' : userBalance.totalOwed < 0 ? 'text-red-600' : 'text-surface-900')}>
                {userBalance.totalOwed > 0 ? '+' : ''}{formatCurrency(userBalance.totalOwed)}
              </p>
              <p className="text-sm text-surface-500 mt-1">
                {userBalance.totalOwed > 0 ? 'Friends owe you' : userBalance.totalOwed < 0 ? 'You owe friends' : 'All settled'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-surface-500">Total Expenses</p>
              <p className="text-xl font-bold text-surface-900">{formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-surface-500 -mt-2">
        Balances for this occasion only. Completed settlements are applied in the Settle Up tab.
      </p>

      {/* Balances */}
      <div>
        <h4 className="font-medium text-surface-900 mb-3">Balances</h4>
        <Card>
          <CardContent className="p-0">
            {balances.filter(b => b.friendId !== 'USER').map(balance => {
              const friend = friends.find(f => f.id === balance.friendId);
              if (!friend) return null;
              const owes = balance.totalOwed;
              
              return (
                <div key={balance.friendId} className="flex items-center justify-between px-5 py-4 border-b border-surface-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <Avatar name={friend.name} src={friend.avatarUrl} size="md" />
                    <div>
                      <p className="font-medium text-surface-900">{friend.name}</p>
                      <p className="text-sm text-surface-500">
                        {balance.occasions[0]?.expenses.length || 0} expenses
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={cn('font-mono font-semibold', owes > 0 ? 'text-green-600' : owes < 0 ? 'text-red-600' : 'text-surface-500')}>
                      {owes > 0 ? '+' : ''}{formatCurrency(owes)}
                    </p>
                    <p className="text-xs text-surface-500">
                      {owes > 0 ? 'Gets back' : owes < 0 ? 'Pays' : 'Settled'}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Expenses */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-medium text-surface-900">Expenses</h4>
          <Button size="sm" variant="ghost" onClick={onAddExpense}>
            Add Expense
          </Button>
        </div>
        <Card>
          <CardContent className="p-0">
            {expenses.length === 0 ? (
              <div className="p-8 text-center text-surface-500">
                No expenses yet
              </div>
            ) : (
              expenses.slice().reverse().map(expense => {
                const paidByFriend = expense.paidBy === 'USER' ? { name: 'You', id: 'USER' } : friends.find(f => f.id === expense.paidBy);
                const splitNames = expense.splitAmong.map(id => id === 'USER' ? 'You' : friends.find(f => f.id === id)?.name).filter(Boolean).join(', ');
                
                return (
                  <div key={expense.id} className="px-5 py-4 border-b border-surface-100 last:border-0">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-surface-900 truncate">{expense.description}</p>
                        <p className="text-sm text-surface-500">
                          Paid by {paidByFriend?.name} · Split: {splitNames}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-surface-900 ml-4">
                        {formatCurrency(expense.amount)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Prepayments */}
      {prepayments.length > 0 && (
        <div>
          <h4 className="font-medium text-surface-900 mb-3">Prepayments</h4>
          <Card>
            <CardContent className="p-0">
              {prepayments.map(prepayment => {
                const friend = friends.find(f => f.id === prepayment.friendId);
                return (
                  <div key={prepayment.id} className="px-5 py-4 border-b border-surface-100 last:border-0 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar name={friend?.name} src={friend?.avatarUrl} size="sm" />
                      <div>
                        <p className="font-medium text-surface-900">{friend?.name}</p>
                        <p className="text-sm text-surface-500">{prepayment.note || 'Prepayment'}</p>
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-blue-600">
                      {formatCurrency(prepayment.amount)}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button variant="ghost" onClick={onAddPrepayment} className="flex-1">
          Record Prepayment
        </Button>
        <Button variant="secondary" onClick={onAddExpense} className="flex-1">
          Add Expense
        </Button>
        <Button variant="primary" onClick={onSettle} className="flex-1">
          Settle Up
        </Button>
      </div>
    </div>
  );
}