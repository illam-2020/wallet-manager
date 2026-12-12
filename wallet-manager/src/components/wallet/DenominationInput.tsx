import { useState, useEffect } from 'react';
import { cn, formatCurrency } from '../../lib/utils';
import type { PocketInventory } from '../../types';
import {
  DENOMINATIONS,
  NOTES,
  COINS,
  DENOMINATION_LABELS,
  DENOMINATION_TYPES,
  getDenominationColor,
  calculateIncomeBreakdown,
  calculateOptimalPayment,
  calculateDenominationTotal
} from '../../lib/denomination';

interface DenominationInputProps {
  amount: number;
  pocket: PocketInventory;
  mode: 'income' | 'expense';
  onChange: (denominations: PocketInventory) => void;
  onConfirm: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export function DenominationInput({ amount, pocket, mode, onChange, onConfirm, isOpen, onClose }: DenominationInputProps) {
  const [breakdown, setBreakdown] = useState<PocketInventory>({});
  const [showCoins, setShowCoins] = useState(true);

  // Suggest a breakdown whenever the amount or mode changes.
  useEffect(() => {
    if (amount > 0) {
      if (mode === 'income') {
        setBreakdown(calculateIncomeBreakdown(amount).denominations);
      } else {
        setBreakdown(calculateOptimalPayment(amount, pocket).give);
      }
    } else {
      setBreakdown({});
    }
  }, [amount, mode, pocket]);

  const totalGiven = calculateDenominationTotal(breakdown);
  const change = mode === 'expense' && totalGiven > amount ? totalGiven - amount : 0;

  const increment = (denom: number) => {
    const current = breakdown[denom] || 0;
    const available = pocket[denom] || 0;
    if (mode === 'expense' && current >= available) return;
    setBreakdown(prev => ({ ...prev, [denom]: current + 1 }));
  };

  const decrement = (denom: number) => {
    const current = breakdown[denom] || 0;
    if (current <= 0) return;
    setBreakdown(prev => ({ ...prev, [denom]: current - 1 }));
  };

  const autoFill = () => {
    if (mode === 'income') {
      setBreakdown(calculateIncomeBreakdown(amount).denominations);
    } else {
      setBreakdown(calculateOptimalPayment(amount, pocket).give);
    }
  };

  const handleConfirm = () => {
    onChange(breakdown);
    onConfirm();
  };

  if (!isOpen) return null;

  const visible = (group: number[]) =>
    group.filter(d => (breakdown[d] || 0) > 0 || (mode === 'income' && amount >= d) || (mode === 'expense' && (pocket[d] || 0) > 0));

  const notes = visible(NOTES);
  const coins = visible(COINS);
  const insufficient = mode === 'expense' && totalGiven < amount;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="denom-title">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div className="fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-xl animate-slide-up max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200 sticky top-0 bg-white/95 backdrop-blur z-10 rounded-t-3xl">
          <div>
            <h2 id="denom-title" className="text-lg font-semibold text-surface-900">
              {mode === 'income' ? 'Money Received' : 'Pay with Cash'}
            </h2>
            <p className="mt-0.5 text-sm text-surface-500">
              {mode === 'income'
                ? 'Adjust the notes/coins you received'
                : 'Select notes/coins to pay — change is calculated automatically'}
            </p>
          </div>
          <button onClick={onClose} className="btn-ghost p-2 rounded-xl text-surface-500 hover:text-surface-700" aria-label="Close">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 border-b border-surface-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-surface-500">Total Amount</p>
              <p className="text-3xl font-bold text-surface-900">{formatCurrency(amount)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-surface-500">{mode === 'income' ? 'You Receive' : 'You Pay'}</p>
              <p className="text-2xl font-bold text-primary-600">{formatCurrency(totalGiven)}</p>
              {change > 0 && <p className="text-sm text-green-600 mt-1">Change: {formatCurrency(change)}</p>}
            </div>
          </div>
        </div>

        <div className="p-5 pb-8">
          {notes.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-surface-500 uppercase tracking-wider mb-3">Notes</h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {notes.map(denom => (
                  <DenominationChip
                    key={denom}
                    denomination={denom}
                    count={breakdown[denom] || 0}
                    available={pocket[denom] || 0}
                    mode={mode}
                    onIncrement={increment}
                    onDecrement={decrement}
                  />
                ))}
              </div>
            </div>
          )}

          {coins.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-surface-500 uppercase tracking-wider">Coins</h3>
                <button onClick={() => setShowCoins(v => !v)} className="text-sm font-medium text-primary-600 hover:text-primary-700">
                  {showCoins ? 'Hide' : 'Show'}
                </button>
              </div>
              {showCoins && (
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {coins.map(denom => (
                    <DenominationChip
                      key={denom}
                      denomination={denom}
                      count={breakdown[denom] || 0}
                      available={pocket[denom] || 0}
                      mode={mode}
                      onIncrement={increment}
                      onDecrement={decrement}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-surface-100">
            <button onClick={autoFill} className="btn-secondary flex-1">Auto-Fill</button>
            <button onClick={() => setBreakdown({})} className="btn-ghost flex-1">Clear</button>
          </div>

          <button onClick={handleConfirm} disabled={totalGiven === 0 || insufficient} className="btn-primary w-full mt-4 text-lg py-3">
            {mode === 'income'
              ? 'Confirm Received'
              : change > 0
                ? `Pay & Get Change (${formatCurrency(change)})`
                : 'Confirm Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ChipProps {
  denomination: number;
  count: number;
  available: number;
  mode: 'income' | 'expense';
  onIncrement: (denom: number) => void;
  onDecrement: (denom: number) => void;
}

function DenominationChip({ denomination, count, available, mode, onIncrement, onDecrement }: ChipProps) {
  const isNote = DENOMINATION_TYPES[denomination] === 'note';
  const colorClass = getDenominationColor(denomination);
  const canIncrement = mode === 'income' || count < available;

  return (
    <div className={cn('denomination-chip', count > 0 && 'bg-primary-50 border-primary-300', colorClass)}>
      <button
        onClick={() => onDecrement(denomination)}
        disabled={count <= 0}
        className="p-1 rounded-lg text-surface-600 hover:bg-surface-200 disabled:opacity-30 disabled:cursor-not-allowed min-w-[34px] min-h-[34px] flex items-center justify-center"
        aria-label={`Remove LKR ${DENOMINATION_LABELS[denomination]}`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
        </svg>
      </button>

      <div className="flex flex-col items-center justify-center min-w-[44px]">
        <span className={cn('font-mono font-semibold', isNote ? 'text-sm' : 'text-xs')}>
          {DENOMINATION_LABELS[denomination]}
        </span>
        <span className={cn('font-mono text-lg font-bold', count > 0 ? 'text-primary-700' : 'text-surface-400')}>
          {count}
        </span>
        {mode === 'expense' && available > 0 && (
          <span className="text-[10px] text-surface-400">/{available}</span>
        )}
      </div>

      <button
        onClick={() => onIncrement(denomination)}
        disabled={!canIncrement}
        className="p-1 rounded-lg text-surface-600 hover:bg-surface-200 disabled:opacity-30 disabled:cursor-not-allowed min-w-[34px] min-h-[34px] flex items-center justify-center"
        aria-label={`Add LKR ${DENOMINATION_LABELS[denomination]}`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>
    </div>
  );
}
