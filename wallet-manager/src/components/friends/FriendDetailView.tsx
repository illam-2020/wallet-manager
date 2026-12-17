import { useMemo, useState } from 'react';
import { cn, formatCurrency, formatDate } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Sheet } from '../ui/Sheet';
import { calculateNetBalances } from '../../lib/split-calculations';
import type {
  Friend,
  Transaction,
  Occasion,
  OccasionExpense,
  Prepayment,
  Loan
} from '../../types';

interface FriendDetailViewProps {
  open: boolean;
  onClose: () => void;
  friend: Friend | null;
  friends: Friend[];
  occasions: Occasion[];
  transactions: Transaction[];
  occasionExpenses: OccasionExpense[];
  prepayments: Prepayment[];
  loans?: Loan[];
}

type HistoryKind = 'transaction' | 'occasion' | 'prepayment' | 'settlement' | 'loan';

interface HistoryItem {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  kind: HistoryKind;
  /** Direction relative to the user: 'in' = value came to you, 'out' = value went out / you covered it */
  direction: 'in' | 'out' | 'neutral';
}

const TABS: { id: 'all' | HistoryKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'transaction', label: 'Transactions' },
  { id: 'occasion', label: 'Occasions' },
  { id: 'prepayment', label: 'Prepayments' },
  { id: 'settlement', label: 'Settlements' },
  { id: 'loan', label: 'Loans' }
];

const LOAN_CATEGORIES = ['Loan Given', 'Loan Received', 'Loan Repaid', 'Loan Repayment'];

export function FriendDetailView({
  open,
  onClose,
  friend,
  friends,
  occasions,
  transactions,
  occasionExpenses,
  prepayments,
  loans = []
}: FriendDetailViewProps) {
  const [activeTab, setActiveTab] = useState<'all' | HistoryKind>('all');

  const items = useMemo<HistoryItem[]>(() => {
    if (!friend) return [];
    const occasionMap = new Map(occasions.map(o => [o.id, o]));
    const list: HistoryItem[] = [];

    // Regular transactions, settlements and loans recorded as transactions
    for (const tx of transactions) {
      if (tx.friendId !== friend.id) continue;
      const isSettlement = tx.category === 'Friend Repayment';
      const isLoan = LOAN_CATEGORIES.includes(tx.category);
      list.push({
        id: tx.id,
        date: tx.date,
        title: tx.note || tx.category,
        subtitle: `${tx.category} · ${tx.paymentMethod}`,
        amount: tx.amount,
        kind: isSettlement ? 'settlement' : isLoan ? 'loan' : 'transaction',
        direction: tx.type === 'INCOME' ? 'in' : 'out'
      });
    }

    // Occasion expenses the friend paid or shared
    for (const expense of occasionExpenses) {
      const isPayer = expense.paidBy === friend.id;
      const isParticipant = expense.splitAmong.includes(friend.id);
      if (!isPayer && !isParticipant) continue;

      const custom = expense.customSplits;
      const share = custom && custom[friend.id] !== undefined
        ? custom[friend.id]
        : isParticipant && expense.splitAmong.length > 0
          ? expense.amount / expense.splitAmong.length
          : 0;

      const occasionTitle = occasionMap.get(expense.occasionId)?.title || 'Occasion';
      const payerName = expense.paidBy === 'USER'
        ? 'You'
        : expense.paidBy === friend.id
          ? friend.name
          : friends.find(f => f.id === expense.paidBy)?.name || 'Someone';

      list.push({
        id: `exp-${expense.id}`,
        date: expense.date,
        title: expense.description,
        subtitle: `${occasionTitle} · ${expense.amount.toFixed(2)} paid by ${payerName}${isParticipant ? ` · share ${formatCurrency(share)}` : ''}`,
        amount: isPayer ? expense.amount : share,
        kind: 'occasion',
        direction: isPayer ? 'out' : 'neutral'
      });
    }

    // Prepayments received from the friend
    for (const prepayment of prepayments) {
      if (prepayment.friendId !== friend.id) continue;
      const occasionTitle = occasionMap.get(prepayment.occasionId)?.title || 'Occasion';
      list.push({
        id: `pre-${prepayment.id}`,
        date: prepayment.date,
        title: prepayment.note || 'Prepayment',
        subtitle: `${occasionTitle} · paid up front`,
        amount: prepayment.amount,
        kind: 'prepayment',
        direction: 'in'
      });
    }

    // Loans tracked separately
    for (const loan of loans) {
      if (loan.friendId !== friend.id) continue;
      const outstanding = Math.max(0, loan.amount - loan.repaidAmount);
      list.push({
        id: `loan-${loan.id}`,
        date: loan.date,
        title: loan.note || (loan.direction === 'given' ? 'Loan given' : 'Loan received'),
        subtitle: `${loan.direction === 'given' ? 'You lent' : 'You borrowed'} · ${formatCurrency(loan.amount)}${loan.repaidAmount > 0 ? ` · repaid ${formatCurrency(loan.repaidAmount)}` : ''} · outstanding ${formatCurrency(outstanding)}`,
        amount: loan.amount,
        kind: 'loan',
        direction: loan.direction === 'given' ? 'out' : 'in'
      });
    }

    list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  }, [friend, friends, occasions, transactions, occasionExpenses, prepayments, loans]);

  const summary = useMemo(() => {
    if (!friend) {
      return { totalIn: 0, totalOut: 0, net: 0, netLabel: 'Settled', netTone: 'neutral' as const };
    }

    const totalIn =
      items.filter(i => i.direction === 'in').reduce((sum, i) => sum + i.amount, 0);
    const totalOut =
      items.filter(i => i.direction === 'out').reduce((sum, i) => sum + i.amount, 0);

    const balances = calculateNetBalances(occasions, friends, occasionExpenses, prepayments, transactions, loans);
    const friendBalance = balances.find(b => b.friendId === friend.id)?.totalOwed ?? 0;
    // Convention: friendBalance < 0 means the friend owes you.
    const net = -friendBalance;
    const netLabel = Math.abs(net) < 0.01 ? 'Settled' : net > 0 ? 'Friend owes you' : 'You owe friend';
    const netTone = Math.abs(net) < 0.01 ? ('neutral' as const) : net > 0 ? ('positive' as const) : ('negative' as const);

    return { totalIn, totalOut, net, netLabel, netTone };
  }, [friend, friends, occasions, occasionExpenses, prepayments, transactions, loans, items]);

  const filtered = activeTab === 'all' ? items : items.filter(i => i.kind === activeTab);

  if (!friend) return null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={friend.name}
      description={`${items.length} transaction${items.length !== 1 ? 's' : ''} in history`}
      maxHeight="90vh"
    >
      <div className="space-y-4 pb-4">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-3 rounded-xl bg-green-50 border border-green-100">
            <p className="text-xs text-green-700 font-medium">Received</p>
            <p className="font-mono font-bold text-green-700 mt-0.5 truncate">{formatCurrency(summary.totalIn)}</p>
          </div>
          <div className="p-3 rounded-xl bg-red-50 border border-red-100">
            <p className="text-xs text-red-700 font-medium">Given</p>
            <p className="font-mono font-bold text-red-700 mt-0.5 truncate">{formatCurrency(summary.totalOut)}</p>
          </div>
          <div
            className={cn(
              'p-3 rounded-xl border',
              summary.netTone === 'positive'
                ? 'bg-green-50 border-green-100'
                : summary.netTone === 'negative'
                  ? 'bg-red-50 border-red-100'
                  : 'bg-surface-50 border-surface-100'
            )}
          >
            <p className="text-xs font-medium text-surface-600">Net</p>
            <p
              className={cn(
                'font-mono font-bold mt-0.5 truncate',
                summary.netTone === 'positive'
                  ? 'text-green-700'
                  : summary.netTone === 'negative'
                    ? 'text-red-700'
                    : 'text-surface-700'
              )}
            >
              {summary.net > 0 ? '+' : ''}{formatCurrency(summary.net)}
            </p>
          </div>
        </div>
        <p
          className={cn(
            'text-sm font-medium text-center -mt-2',
            summary.netTone === 'positive'
              ? 'text-green-700'
              : summary.netTone === 'negative'
                ? 'text-red-700'
                : 'text-surface-500'
          )}
        >
          {summary.netLabel}
        </p>

        {/* Tabs */}
        <div className="flex gap-1 bg-surface-100 p-1 rounded-xl overflow-x-auto">
          {TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 whitespace-nowrap py-2 px-3 rounded-lg text-xs font-medium transition-all',
                activeTab === tab.id
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* History list */}
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-surface-500">
            <Avatar name={friend.name} src={friend.avatarUrl} size="lg" />
            <p className="mt-3 text-sm">No {activeTab === 'all' ? '' : activeTab} history with {friend.name} yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(item => (
              <div key={item.id} className="p-3 bg-surface-50 rounded-xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-surface-900 truncate">{item.title}</p>
                  <p className="text-xs text-surface-500 truncate">{item.subtitle}</p>
                  <p className="text-[11px] text-surface-400 mt-0.5">{formatDate(item.date)}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p
                    className={cn(
                      'font-mono font-semibold',
                      item.direction === 'in'
                        ? 'text-green-600'
                        : item.direction === 'out'
                          ? 'text-red-600'
                          : 'text-surface-700'
                    )}
                  >
                    {item.direction === 'in' ? '+' : item.direction === 'out' ? '-' : ''}
                    {formatCurrency(item.amount)}
                  </p>
                  <Badge variant="default">
                    {item.kind === 'transaction'
                      ? 'Transaction'
                      : item.kind === 'occasion'
                        ? 'Occasion'
                        : item.kind === 'prepayment'
                          ? 'Prepayment'
                          : item.kind === 'settlement'
                            ? 'Settlement'
                            : 'Loan'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
