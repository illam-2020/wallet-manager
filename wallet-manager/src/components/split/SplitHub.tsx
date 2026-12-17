import { useState, useMemo } from 'react';
import { cn, formatCurrency, formatRelativeTime, generateId } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { Avatar, AvatarGroup } from '../ui/Avatar';
import { Sheet } from '../ui/Sheet';
import { OccasionCard } from './OccasionCard';
import { SettleUp } from './SettleUp';
import { BulkPrepaymentForm } from './BulkPrepaymentForm';
import { FriendDetailView } from '../friends/FriendDetailView';
import { calculateNetBalances, calculateSettlements } from '../../lib/split-calculations';
import type { Settlement } from '../../types';
import type { Friend, Occasion, OccasionExpense, Prepayment, PocketInventory, Transaction } from '../../types';
import { TransactionForm } from '../wallet/TransactionForm';

interface SplitHubProps {
  friends: Friend[];
  occasions: Occasion[];
  occasionExpenses: OccasionExpense[];
  prepayments: Prepayment[];
  transactions: Transaction[];
  pocket: PocketInventory;
  onAddFriend: (friend: Omit<Friend, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>) => void;
  onEditFriend: (id: string, updates: Partial<Friend>) => void;
  onDeleteFriend: (id: string) => void;
  onAddOccasion: (occasion: Omit<Occasion, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>) => void;
  onEditOccasion: (id: string, updates: Partial<Occasion>) => void;
  onDeleteOccasion: (id: string) => void;
  onAddExpense: (expense: Omit<OccasionExpense, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>, deductFromPocket?: boolean) => void;
  onEditExpense: (id: string, updates: Partial<OccasionExpense>) => void;
  onDeleteExpense: (id: string) => void;
  onAddPrepayment: (prepayment: Omit<Prepayment, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>, receivedInCash?: boolean) => void;
  onAddPrepaymentsBulk: (prepayments: Omit<Prepayment, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>[], receivedInCash?: boolean) => void;
  onSettle: (settlement: Settlement, paymentMethod: 'CASH' | 'BANK' | 'CARD' | 'ONLINE', denominations?: PocketInventory) => void;
}

export function SplitHub({
  friends,
  occasions,
  occasionExpenses,
  prepayments,
  transactions,
  pocket,
  onAddFriend,
  onEditFriend,
  onDeleteFriend,
  onAddOccasion,
  onEditOccasion,
  onDeleteOccasion,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onAddPrepayment,
  onAddPrepaymentsBulk,
  onSettle
}: SplitHubProps) {
  const [activeTab, setActiveTab] = useState<'occasions' | 'friends' | 'settle'>('occasions');
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showAddOccasion, setShowAddOccasion] = useState(false);
  const [editingOccasion, setEditingOccasion] = useState<Occasion | null>(null);
  const [showAddExpense, setShowAddExpense] = useState<{ occasion: Occasion } | null>(null);
  const [showAddPrepayment, setShowAddPrepayment] = useState<{ occasion: Occasion } | null>(null);
  const [prepaymentMode, setPrepaymentMode] = useState<'single' | 'bulk'>('single');
  const [showSettle, setShowSettle] = useState(false);
  const [editingFriend, setEditingFriend] = useState<Friend | null>(null);
  const [viewingFriend, setViewingFriend] = useState<Friend | null>(null);

  // Calculate settlements
  const netBalances = useMemo(
    () => calculateNetBalances(occasions, friends, occasionExpenses, prepayments, transactions),
    [occasions, friends, occasionExpenses, prepayments, transactions]
  );
  
  const settlements = useMemo(
    () => calculateSettlements(netBalances),
    [netBalances]
  );

  // Tabs
  const tabs = [
    { id: 'occasions', label: 'Occasions', count: occasions.length },
    { id: 'friends', label: 'Friends', count: friends.length },
    { id: 'settle', label: 'Settle Up', count: settlements.length }
  ] as const;

  return (
    <div className="space-y-5">
      {/* Tab Bar */}
      <div className="flex gap-1 bg-surface-100 p-1 rounded-xl">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={cn(
              'flex-1 py-2.5 px-3 rounded-lg text-sm font-medium transition-all',
              activeTab === tab.id
                ? 'bg-white text-surface-900 shadow-sm'
                : 'text-surface-600 hover:text-surface-900'
            )}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className={cn('ml-2 px-1.5 py-0.5 text-xs rounded-full', activeTab === tab.id ? 'bg-primary-100 text-primary-700' : 'bg-surface-200 text-surface-600')}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Occasions Tab */}
      {activeTab === 'occasions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-surface-900">Occasions</h2>
            <Button size="sm" onClick={() => setShowAddOccasion(true)}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Occasion
            </Button>
          </div>

          {occasions.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <svg className="w-16 h-16 mx-auto text-surface-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <h3 className="text-lg font-medium text-surface-900">No occasions yet</h3>
                <p className="text-surface-500 mt-1">Create an occasion to track shared expenses</p>
                <Button onClick={() => setShowAddOccasion(true)} className="mt-4" size="sm">
                  Create Occasion
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {occasions.map(occasion => (
                <OccasionCard
                  key={occasion.id}
                  occasion={occasion}
                  friends={friends}
                  expenses={occasionExpenses.filter(e => e.occasionId === occasion.id)}
                  prepayments={prepayments.filter(p => p.occasionId === occasion.id)}
                  onAddExpense={(occ) => setShowAddExpense({ occasion: occ })}
                  onAddPrepayment={(occ) => { setPrepaymentMode('single'); setShowAddPrepayment({ occasion: occ }); }}
                  onSettle={() => setShowSettle(true)}
                  onEdit={(occ) => setEditingOccasion(occ)}
                  onDelete={(occ) => onDeleteOccasion(occ.id)}
                  onDeleteExpense={onDeleteExpense}
                  onShowFriend={(friend) => setViewingFriend(friend)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Friends Tab */}
      {activeTab === 'friends' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-surface-900">Friends</h2>
            <Button size="sm" onClick={() => setShowAddFriend(true)}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              Add Friend
            </Button>
          </div>

          {friends.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <svg className="w-16 h-16 mx-auto text-surface-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h3 className="text-lg font-medium text-surface-900">No friends added</h3>
                <p className="text-surface-500 mt-1">Add friends to split expenses with them</p>
                <Button onClick={() => setShowAddFriend(true)} className="mt-4" size="sm">
                  Add Friend
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {friends.map(friend => {
                const friendBalances = netBalances.find(b => b.friendId === friend.id);
                // Positive here means the friend still owes the user.
                const balance = -(friendBalances?.totalOwed || 0);
                const friendExpenses = occasionExpenses.filter(e => e.paidBy === friend.id || e.splitAmong.includes(friend.id));
                const friendPrepayments = prepayments.filter(p => p.friendId === friend.id);
                
                return (
                  <Card key={friend.id} className="p-0">
                    <div className="p-4">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setViewingFriend(friend)}
                          className="flex items-center gap-3 text-left min-w-0 flex-1"
                        >
                          <Avatar name={friend.name} src={friend.avatarUrl} size="lg" />
                          <div className="min-w-0">
                            <p className="font-semibold text-surface-900 truncate">{friend.name}</p>
                            <p className="text-sm text-surface-500 truncate">
                              {friendExpenses.length} expenses · {friendPrepayments.length} prepayments
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-3">
                          {balance !== 0 && (
                            <Badge variant={balance > 0 ? 'success' : 'danger'}>
                              {balance > 0 ? '+' : ''}{formatCurrency(balance)}
                            </Badge>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setEditingFriend(friend)}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Settle Up Tab */}
      {activeTab === 'settle' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-surface-900">Settle Up</h2>
            <Button variant="primary" size="sm" onClick={() => setShowSettle(true)} disabled={settlements.length === 0}>
              Settle All
            </Button>
          </div>

          {settlements.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-surface-900">All Settled!</h3>
                <p className="text-surface-500 mt-1">No pending settlements at the moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {settlements.map(settlement => {
                const from = settlement.from === 'USER' ? null : friends.find(f => f.id === settlement.from);
                const to = settlement.to === 'USER' ? null : friends.find(f => f.id === settlement.to);
                const fromName = settlement.from === 'USER' ? 'You' : from?.name || settlement.from;
                const toName = settlement.to === 'USER' ? 'You' : to?.name || settlement.to;

                return (
                  <Card key={settlement.from + settlement.to} className="border-l-4 border-primary-500">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <Avatar name={fromName} src={from?.avatarUrl} size="md" />
                          <div className="min-w-0">
                            <p className="font-medium text-surface-900 truncate">{fromName}</p>
                            <p className="text-sm text-surface-500">owes</p>
                          </div>
                          <svg className="w-5 h-5 text-surface-300 mx-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                          </svg>
                          <Avatar name={toName} src={to?.avatarUrl} size="md" />
                          <div className="min-w-0">
                            <p className="font-medium text-surface-900 truncate">{toName}</p>
                            <p className="text-sm text-surface-500">receives</p>
                          </div>
                        </div>
                        <div className="text-right ml-4">
                          <p className="text-xl font-bold text-primary-600">{formatCurrency(settlement.amount)}</p>
                          <Button size="sm" variant="primary" onClick={() => setShowSettle(true)}>
                            Settle
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Friend Sheet */}
      <Sheet
        open={showAddFriend || !!editingFriend}
        onClose={() => { setShowAddFriend(false); setEditingFriend(null); }}
        title={editingFriend ? 'Edit Friend' : 'Add Friend'}
        maxHeight="80vh"
      >
        <FriendForm
          friend={editingFriend}
          onSubmit={(data) => {
            if (editingFriend) {
              onEditFriend(editingFriend.id, data);
            } else {
              onAddFriend(data);
            }
            setShowAddFriend(false);
            setEditingFriend(null);
          }}
          onClose={() => { setShowAddFriend(false); setEditingFriend(null); }}
        />
      </Sheet>

      {/* Add / Edit Occasion Sheet */}
      <Sheet
        open={showAddOccasion || !!editingOccasion}
        onClose={() => { setShowAddOccasion(false); setEditingOccasion(null); }}
        title={editingOccasion ? 'Edit Occasion' : 'Create Occasion'}
        maxHeight="80vh"
      >
        <OccasionForm
          friends={friends}
          occasion={editingOccasion}
          onSubmit={(data) => {
            if (editingOccasion) {
              onEditOccasion(editingOccasion.id, data);
              setEditingOccasion(null);
            } else {
              onAddOccasion(data);
              setShowAddOccasion(false);
            }
          }}
          onClose={() => { setShowAddOccasion(false); setEditingOccasion(null); }}
        />
      </Sheet>

      {/* Add Expense Sheet */}
      <Sheet
        open={!!showAddExpense}
        onClose={() => setShowAddExpense(null)}
        title="Add Expense"
        maxHeight="90vh"
      >
        {showAddExpense && (
          <OccasionExpenseForm
            occasion={showAddExpense.occasion}
            friends={friends}
            onSubmit={(data, deduct) => {
              onAddExpense(data, deduct);
              setShowAddExpense(null);
            }}
            onClose={() => setShowAddExpense(null)}
          />
        )}
      </Sheet>

      {/* Add Prepayment Sheet */}
      <Sheet
        open={!!showAddPrepayment}
        onClose={() => setShowAddPrepayment(null)}
        title="Record Prepayment"
        description="Money a friend paid you up front for this occasion"
        maxHeight="85vh"
      >
        {showAddPrepayment && (
          <div>
            <div className="px-5 pt-5">
              <div className="flex gap-1 bg-surface-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPrepaymentMode('single')}
                  className={cn(
                    'flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all',
                    prepaymentMode === 'single'
                      ? 'bg-white text-surface-900 shadow-sm'
                      : 'text-surface-600 hover:text-surface-900'
                  )}
                >
                  Single Friend
                </button>
                <button
                  type="button"
                  onClick={() => setPrepaymentMode('bulk')}
                  className={cn(
                    'flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all',
                    prepaymentMode === 'bulk'
                      ? 'bg-white text-surface-900 shadow-sm'
                      : 'text-surface-600 hover:text-surface-900'
                  )}
                >
                  All Members
                </button>
              </div>
            </div>
            {prepaymentMode === 'single' ? (
              <PrepaymentForm
                occasion={showAddPrepayment.occasion}
                friends={friends}
                onSubmit={(data, receivedInCash) => {
                  onAddPrepayment(data, receivedInCash);
                  setShowAddPrepayment(null);
                }}
                onClose={() => setShowAddPrepayment(null)}
              />
            ) : (
              <BulkPrepaymentForm
                occasion={showAddPrepayment.occasion}
                friends={friends}
                onSubmit={(data, receivedInCash) => {
                  onAddPrepaymentsBulk(data, receivedInCash);
                  setShowAddPrepayment(null);
                }}
                onClose={() => setShowAddPrepayment(null)}
              />
            )}
          </div>
        )}
      </Sheet>

      {/* Friend History Sheet */}
      <FriendDetailView
        open={!!viewingFriend}
        onClose={() => setViewingFriend(null)}
        friend={viewingFriend}
        friends={friends}
        occasions={occasions}
        transactions={transactions}
        occasionExpenses={occasionExpenses}
        prepayments={prepayments}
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

function FriendForm({ friend, onSubmit, onClose }: { 
  friend: Friend | null; 
  onSubmit: (data: { name: string; phone?: string; avatarUrl?: string }) => void; 
  onClose: () => void; 
}) {
  const [name, setName] = useState(friend?.name || '');
  const [phone, setPhone] = useState(friend?.phone || '');
  
  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit({ name, phone: phone || undefined }); }} className="p-5 space-y-4">
      <Input label="Name" value={name} onChange={e => setName(e.target.value)} placeholder="Friend's name" required />
      <Input label="Phone (optional)" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+94 XX XXX XXXX" type="tel" />
      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={!name.trim()}>
          {friend ? 'Save Changes' : 'Add Friend'}
        </Button>
      </div>
    </form>
  );
}

function OccasionForm({ friends, occasion, onSubmit, onClose }: { 
  friends: Friend[]; 
  occasion?: Occasion | null;
  onSubmit: (data: Omit<Occasion, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>) => void; 
  onClose: () => void; 
}) {
  const isEditing = !!occasion;
  const [title, setTitle] = useState(occasion?.title || '');
  const [date, setDate] = useState(
    occasion?.date ? new Date(occasion.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
  );
  const [memberIds, setMemberIds] = useState<string[]>(occasion?.memberIds || []);
  
  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit({ title: title.trim(), date: new Date(date).toISOString(), memberIds }); }} className="p-5 space-y-4">
      <Input label="Occasion Title" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g., Badminton Court, Weekend Trip" required />
      <Input label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      
      <div>
        <label className="label">Participants</label>
        <div className="space-y-2">
          {friends.length === 0 && (
            <p className="text-sm text-surface-500">Add friends first to include them in an occasion.</p>
          )}
          {friends.map(f => (
            <label key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 hover:bg-surface-100 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={memberIds.includes(f.id)}
                onChange={e => setMemberIds(prev => e.target.checked ? [...prev, f.id] : prev.filter(id => id !== f.id))}
                className="w-5 h-5 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
              />
              <Avatar name={f.name} src={f.avatarUrl} size="md" />
              <span className="font-medium text-surface-900">{f.name}</span>
            </label>
          ))}
        </div>
      </div>
      
      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={!title.trim() || memberIds.length === 0}>
          {isEditing ? 'Save Changes' : 'Create Occasion'}
        </Button>
      </div>
    </form>
  );
}

function OccasionExpenseForm({ occasion, friends, onSubmit, onClose }: { 
  occasion: Occasion; 
  friends: Friend[]; 
  onSubmit: (data: Omit<OccasionExpense, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>, deductFromPocket: boolean) => void; 
  onClose: () => void; 
}) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<'USER' | string>('USER');
  const [splitAmong, setSplitAmong] = useState<string[]>(['USER', ...occasion.memberIds]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [deductFromPocket, setDeductFromPocket] = useState(true);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  
  const allParticipants = ['USER', ...occasion.memberIds];
  const participantOptions = allParticipants.map(id => ({
    value: id,
    label: id === 'USER' ? 'You' : friends.find(f => f.id === id)?.name || id
  }));

  const totalAmount = Number(amount) || 0;
  const customTotal = splitAmong.reduce((sum, id) => sum + (Number(customAmounts[id]) || 0), 0);
  const customDifference = Math.round((totalAmount - customTotal) * 100) / 100;
  const customValid = splitMode === 'equal' || (totalAmount > 0 && Math.abs(customDifference) < 0.005);

  // Split total equally to the cent, assigning the rounding remainder to the first participant.
  const distributeEqually = (participants: string[], value: number) => {
    const next: Record<string, string> = {};
    if (participants.length > 0 && value > 0) {
      const base = Math.floor((value / participants.length) * 100) / 100;
      const remainder = Math.round((value - base * participants.length) * 100) / 100;
      participants.forEach((id, index) => {
        const share = index === 0 ? base + remainder : base;
        next[id] = share.toFixed(2);
      });
    }
    setCustomAmounts(next);
  };

  const handleModeChange = (mode: 'equal' | 'custom') => {
    setSplitMode(mode);
    if (mode === 'custom') distributeEqually(splitAmong, totalAmount);
  };

  const toggleParticipant = (id: string) => {
    const next = splitAmong.includes(id)
      ? splitAmong.filter(v => v !== id)
      : [...splitAmong, id];
    setSplitAmong(next);
    if (splitMode === 'custom') distributeEqually(next, totalAmount);
  };

  const updateCustomAmount = (id: string, value: string) => {
    setCustomAmounts(prev => ({ ...prev, [id]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customValid) return;

    const customSplits = splitMode === 'custom' && splitAmong.length > 0
      ? Object.fromEntries(splitAmong.map(id => [id, Number(customAmounts[id]) || 0]))
      : undefined;

    onSubmit({
      occasionId: occasion.id,
      description,
      amount: totalAmount,
      paidBy,
      splitAmong,
      date: new Date(date).toISOString(),
      customSplits
    }, deductFromPocket && paidBy === 'USER');
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
      <Input label="Description" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g., Court fee, Dinner bill" required />
      <Input label="Amount (LKR)" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required />
      
      <Select
        label="Paid By"
        value={paidBy}
        onChange={e => setPaidBy(e.target.value)}
        options={participantOptions}
        placeholder="Who paid?"
      />

      {paidBy === 'USER' && (
        <label className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 cursor-pointer">
          <input
            type="checkbox"
            checked={deductFromPocket}
            onChange={e => setDeductFromPocket(e.target.checked)}
            className="w-5 h-5 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
          />
          <span className="text-sm text-surface-700">Paid in cash from my pocket</span>
        </label>
      )}
      
      <div>
        <label className="label">Split Among</label>

        {/* Split mode toggle */}
        <div className="flex gap-1 bg-surface-100 p-1 rounded-xl mb-3">
          <button
            type="button"
            onClick={() => handleModeChange('equal')}
            className={cn(
              'flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all',
              splitMode === 'equal'
                ? 'bg-white text-surface-900 shadow-sm'
                : 'text-surface-600 hover:text-surface-900'
            )}
          >
            Equal Split
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('custom')}
            className={cn(
              'flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all',
              splitMode === 'custom'
                ? 'bg-white text-surface-900 shadow-sm'
                : 'text-surface-600 hover:text-surface-900'
            )}
          >
            Custom Amounts
          </button>
        </div>

        <div className="space-y-2">
          {participantOptions.map(opt => {
            const selected = splitAmong.includes(opt.value);
            return (
              <div key={opt.value} className="p-3 rounded-xl bg-surface-50">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleParticipant(opt.value)}
                    className="w-5 h-5 text-primary-600 border-surface-300 rounded focus:ring-primary-500"
                  />
                  <Avatar name={opt.label} size="sm" />
                  <span className="font-medium text-surface-900 flex-1">{opt.label}</span>
                  {splitMode === 'equal' && selected && totalAmount > 0 && (
                    <span className="text-xs text-surface-500 font-mono">
                      {formatCurrency(totalAmount / splitAmong.length)}
                    </span>
                  )}
                </label>
                {splitMode === 'custom' && selected && (
                  <div className="flex items-center gap-2 mt-2 pl-8">
                    <span className="text-xs text-surface-500">LKR</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      value={customAmounts[opt.value] ?? ''}
                      onChange={e => updateCustomAmount(opt.value, e.target.value)}
                      placeholder="0.00"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-surface-200 bg-white text-right font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {splitMode === 'custom' && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-surface-600">
                Allocated <span className="font-mono">{formatCurrency(customTotal)}</span> of{' '}
                <span className="font-mono">{formatCurrency(totalAmount)}</span>
              </span>
              <button
                type="button"
                onClick={() => distributeEqually(splitAmong, totalAmount)}
                disabled={totalAmount <= 0 || splitAmong.length === 0}
                className="text-xs font-medium text-primary-600 hover:text-primary-700 disabled:text-surface-400"
              >
                Split equally
              </button>
            </div>
            {!customValid && (
              <p className="text-xs font-medium text-red-600">
                {Math.abs(customDifference) < 0.005
                  ? 'Enter an amount first and select at least one participant.'
                  : customDifference > 0
                    ? `${formatCurrency(customDifference)} left to allocate.`
                    : `${formatCurrency(Math.abs(customDifference))} over allocated.`}
              </p>
            )}
          </div>
        )}
      </div>
      
      <Input label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      
      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={!description.trim() || !amount || splitAmong.length === 0 || !customValid}>
          Add Expense
        </Button>
      </div>
    </form>
  );
}

function PrepaymentForm({ occasion, friends, onSubmit, onClose }: {
  occasion: Occasion;
  friends: Friend[];
  onSubmit: (data: Omit<Prepayment, 'id' | 'createdAt' | 'updatedAt' | 'syncedAt' | 'deletedAt'>, receivedInCash: boolean) => void;
  onClose: () => void;
}) {
  const [friendId, setFriendId] = useState(occasion.memberIds[0] || '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [receivedInCash, setReceivedInCash] = useState(true);

  const memberOptions = occasion.memberIds.map(id => ({
    value: id,
    label: friends.find(f => f.id === id)?.name || id
  }));

  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSubmit({
          occasionId: occasion.id,
          friendId,
          amount: Number(amount),
          note,
          date: new Date(date).toISOString()
        }, receivedInCash);
        onClose();
      }}
      className="p-5 space-y-4"
    >
      <Select
        label="Friend"
        value={friendId}
        onChange={e => setFriendId(e.target.value)}
        options={memberOptions}
        placeholder="Who paid up front?"
      />
      <Input label="Amount (LKR)" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required />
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
        <Button type="submit" variant="primary" className="flex-1" disabled={!friendId || !amount}>
          Record Prepayment
        </Button>
      </div>
    </form>
  );
}