import { useState, useEffect } from 'react';
import { cn, formatCurrency } from '../../lib/utils';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import {
  DENOMINATION_LABELS,
  calculateIncomeBreakdown,
  calculateOptimalPayment,
  calculateDenominationTotal
} from '../../lib/denomination';
import type { Transaction, Category, PaymentMethod, PocketInventory, TransactionType, Friend, Occasion } from '../../types';
import { CATEGORIES } from '../../types';
import { DenominationInput } from './DenominationInput';

interface TransactionFormProps {
  transaction?: Transaction | null;
  pocket: PocketInventory;
  friends?: Friend[];
  occasions?: Occasion[];
  onSubmit: (tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>) => void;
  onClose: () => void;
  isOpen: boolean;
}

export function TransactionForm({ transaction, pocket, friends = [], occasions = [], onSubmit, onClose, isOpen }: TransactionFormProps) {
  const isEditing = !!transaction;

  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'EXPENSE');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [category, setCategory] = useState<Category>(transaction?.category ?? 'Other');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(transaction?.paymentMethod ?? 'CASH');
  const [note, setNote] = useState(transaction?.note ?? '');
  const [friendId, setFriendId] = useState(transaction?.friendId ?? '');
  const [occasionId, setOccasionId] = useState(transaction?.occasionId ?? '');

  const [showDenomination, setShowDenomination] = useState(false);
  const [denominations, setDenominations] = useState<PocketInventory>(transaction?.denominations ?? {});
  const [formError, setFormError] = useState<string | null>(null);

  const numAmount = Number(amount) || 0;

  // Reset / hydrate the form whenever it is opened.
  useEffect(() => {
    if (!isOpen) return;
    if (transaction) {
      setType(transaction.type);
      setAmount(String(transaction.amount));
      setCategory(transaction.category);
      setPaymentMethod(transaction.paymentMethod);
      setNote(transaction.note);
      setFriendId(transaction.friendId ?? '');
      setOccasionId(transaction.occasionId ?? '');
      setDenominations(transaction.denominations ?? {});
    } else {
      setType('EXPENSE');
      setAmount('');
      setCategory('Other');
      setPaymentMethod('CASH');
      setNote('');
      setFriendId('');
      setOccasionId('');
      setDenominations({});
    }
    setFormError(null);
  }, [isOpen, transaction]);

  const handleDenominationClose = () => {
    if (Object.keys(denominations).length === 0 && numAmount > 0) {
      setDenominations(
        type === 'INCOME'
          ? calculateIncomeBreakdown(numAmount).denominations
          : calculateOptimalPayment(numAmount, pocket).give
      );
    }
    setShowDenomination(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || numAmount <= 0) {
      setFormError('Please enter a valid amount greater than zero.');
      return;
    }

    onSubmit({
      date: transaction?.date ?? new Date().toISOString(),
      type,
      amount: numAmount,
      category,
      paymentMethod,
      friendId: friendId || undefined,
      occasionId: occasionId || undefined,
      note,
      denominations: paymentMethod === 'CASH' && Object.keys(denominations).length > 0 ? denominations : undefined
    });

    onClose();
  };

  if (!isOpen) return null;

  const totalDenominationValue = calculateDenominationTotal(denominations);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tx-title">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-xl animate-slide-up max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 sticky top-0 bg-white/95 backdrop-blur z-10 rounded-t-3xl">
          <h2 id="tx-title" className="text-lg font-semibold text-surface-900">
            {isEditing ? 'Edit Transaction' : type === 'INCOME' ? 'Add Income' : 'Add Expense'}
          </h2>
          <button onClick={onClose} className="btn-ghost p-2 rounded-xl text-surface-500 hover:text-surface-700" aria-label="Close">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 pb-8 space-y-5">
          <div className="flex gap-2">
            {(['INCOME', 'EXPENSE'] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => { setType(t); setDenominations({}); }}
                className={cn(
                  'flex-1 py-3 rounded-xl font-medium transition-all',
                  type === t
                    ? 'bg-primary-100 text-primary-700 border-2 border-primary-300'
                    : 'bg-surface-100 text-surface-600 hover:bg-surface-200 border-2 border-transparent'
                )}
              >
                {t === 'INCOME' ? '💰 Income' : '💸 Expense'}
              </button>
            ))}
          </div>

          <div>
            <label className="label" htmlFor="tx-amount">Amount (LKR)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-surface-400 text-lg font-mono">LKR</span>
              <input
                id="tx-amount"
                type="number"
                value={amount}
                onChange={e => { setAmount(e.target.value); setFormError(null); }}
                className="input pl-14 text-right text-lg font-mono"
                placeholder="0.00"
                step="0.01"
                min="0"
                autoFocus
              />
            </div>
          </div>

          <Select
            label="Category"
            value={category}
            onChange={e => setCategory(e.target.value as Category)}
            options={CATEGORIES.map(c => ({ value: c, label: c }))}
            placeholder="Select category"
          />

          <Select
            label="Payment Method"
            value={paymentMethod}
            onChange={e => { setPaymentMethod(e.target.value as PaymentMethod); setDenominations({}); }}
            options={[
              { value: 'CASH', label: '💵 Cash' },
              { value: 'BANK', label: '🏦 Bank Transfer' },
              { value: 'CARD', label: '💳 Card' },
              { value: 'ONLINE', label: '🌐 Online' }
            ]}
            placeholder="Select payment method"
          />

          {paymentMethod === 'CASH' && (
            <div className="p-3 bg-surface-50 rounded-xl border border-surface-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-surface-700">Cash Breakdown</span>
                <button
                  type="button"
                  onClick={() => setShowDenomination(true)}
                  className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                >
                  {Object.keys(denominations).length > 0 ? 'Edit' : 'Set breakdown'}
                </button>
              </div>
              {Object.keys(denominations).length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(denominations)
                      .sort(([a], [b]) => Number(b) - Number(a))
                      .map(([denom, count]) => (
                        <span key={denom} className="px-2 py-1 text-xs rounded-full bg-white border border-surface-200 font-mono">
                          {DENOMINATION_LABELS[Number(denom)]} × {count}
                        </span>
                      ))}
                  </div>
                  <p className="text-sm text-surface-500 mt-2">
                    Total given: <span className="font-semibold text-surface-900">{formatCurrency(totalDenominationValue)}</span>
                    {type === 'EXPENSE' && totalDenominationValue > numAmount && (
                      <span className="text-green-600 ml-2">Change: {formatCurrency(totalDenominationValue - numAmount)}</span>
                    )}
                  </p>
                </>
              ) : (
                <p className="text-sm text-surface-500">No cash breakdown selected yet.</p>
              )}
            </div>
          )}

          <Input label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} placeholder="What was this for?" />

          <Select
            label="Friend (optional)"
            value={friendId}
            onChange={e => setFriendId(e.target.value)}
            options={[{ value: '', label: 'None' }, ...friends.map(f => ({ value: f.id, label: f.name }))]}
          />

          <Select
            label="Occasion (optional)"
            value={occasionId}
            onChange={e => setOccasionId(e.target.value)}
            options={[{ value: '', label: 'None' }, ...occasions.map(o => ({ value: o.id, label: o.title }))]}
          />

          {formError && (
            <p className="text-sm text-red-600" role="alert">{formError}</p>
          )}

          <div className="flex gap-3 pt-4 border-t border-surface-100">
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" variant="primary" className="flex-1">
              {isEditing ? 'Update' : type === 'INCOME' ? 'Add Income' : 'Add Expense'}
            </Button>
          </div>
        </form>
      </div>

      <DenominationInput
        amount={numAmount}
        pocket={pocket}
        mode={type === 'INCOME' ? 'income' : 'expense'}
        onChange={setDenominations}
        onConfirm={() => setShowDenomination(false)}
        isOpen={showDenomination}
        onClose={handleDenominationClose}
      />
    </div>
  );
}
