import { useState } from 'react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { formatCurrency } from '../../lib/utils';
import type { Occasion, Friend, Prepayment } from '../../types';

interface BulkPrepaymentFormProps {
  occasion: Occasion;
  friends: Friend[];
  onSubmit: (
    prepayments: Omit<Prepayment, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>[],
    receivedInCash: boolean
  ) => void;
  onClose: () => void;
}

/**
 * Record prepayments from several (or all) occasion members in one go.
 * Only members with an amount greater than zero are saved.
 */
export function BulkPrepaymentForm({ occasion, friends, onSubmit, onClose }: BulkPrepaymentFormProps) {
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [receivedInCash, setReceivedInCash] = useState(true);

  const members = occasion.memberIds
    .map(id => friends.find(f => f.id === id))
    .filter((f): f is Friend => !!f);

  const entries = members
    .map(f => ({ friend: f, raw: amounts[f.id] || '', amount: Number(amounts[f.id] || 0) }))
    .filter(e => e.raw !== '' && e.amount > 0);

  const total = entries.reduce((sum, e) => sum + e.amount, 0);

  const setAmount = (id: string, value: string) => {
    setAmounts(prev => ({ ...prev, [id]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (entries.length === 0) return;

    const isoDate = new Date(date).toISOString();
    onSubmit(
      entries.map(entry => ({
        occasionId: occasion.id,
        friendId: entry.friend.id,
        amount: entry.amount,
        note,
        date: isoDate
      })),
      receivedInCash
    );
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
      <div>
        <label className="label">Prepayments from Members</label>
        <div className="space-y-2">
          {members.length === 0 ? (
            <p className="text-sm text-surface-500">This occasion has no members yet.</p>
          ) : (
            members.map(friend => (
              <div key={friend.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-50">
                <Avatar name={friend.name} src={friend.avatarUrl} size="sm" />
                <span className="font-medium text-surface-900 flex-1 truncate">{friend.name}</span>
                <div className="w-32">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={amounts[friend.id] || ''}
                    onChange={e => setAmount(friend.id, e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-surface-200 bg-white text-right font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between">
        <span className="text-sm font-medium text-blue-800">
          {entries.length} prepayment{entries.length !== 1 ? 's' : ''} · Total
        </span>
        <span className="font-mono font-bold text-blue-700">{formatCurrency(total)}</span>
      </div>

      <Input label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g., Paid before the game" />
      <Input label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />

      <label className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 cursor-pointer">
        <input
          type="checkbox"
          checked={receivedInCash}
          onChange={e => setReceivedInCash(e.target.checked)}
          className="w-5 h-5 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
        />
        <span className="text-sm text-surface-700">Received in cash — add to my pocket</span>
      </label>

      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={entries.length === 0}>
          Record {entries.length > 0 ? `${entries.length} ` : ''}Prepayment{entries.length !== 1 ? 's' : ''}
        </Button>
      </div>
    </form>
  );
}
