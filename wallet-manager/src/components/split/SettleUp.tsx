import { useState } from 'react';
import { cn, formatCurrency, generateId } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Sheet } from '../ui/Sheet';
import { Input } from '../ui/Input';
import { DenominationInput } from '../wallet/DenominationInput';
import type { Friend, Settlement } from '../../types';
import { calculateSettlements, generateWhatsAppMessage, generateSettlementSummary } from '../../lib/split-calculations';
import { PocketInventory } from '../../types';

interface SettleUpProps {
  settlements: Settlement[];
  friends: Friend[];
  pocket: PocketInventory;
  onSettle: (settlement: Settlement, paymentMethod: 'CASH' | 'BANK' | 'CARD' | 'ONLINE', denominations?: PocketInventory) => void;
  onClose: () => void;
  isOpen: boolean;
}

export function SettleUp({ settlements, friends, pocket, onSettle, onClose, isOpen }: SettleUpProps) {
  const friendMap = new Map(friends.map(f => [f.id, f]));
  const nameOf = (id: string) => (id === 'USER' ? 'You' : friendMap.get(id)?.name || id);
  const [selectedSettlement, setSelectedSettlement] = useState<Settlement | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK' | 'CARD' | 'ONLINE'>('CASH');
  const [showDenomination, setShowDenomination] = useState(false);
  const [denominations, setDenominations] = useState<PocketInventory>({});
  const [note, setNote] = useState('');

  const handleSettle = (settlement: Settlement) => {
    setSelectedSettlement(settlement);
    setPaymentMethod('CASH');
    setDenominations({});
    setNote(`Settle: ${nameOf(settlement.from)} pays ${nameOf(settlement.to)}`);
  };

  const confirmSettle = () => {
    if (!selectedSettlement) return;
    
    const finalDenominations = paymentMethod === 'CASH' && Object.keys(denominations).length > 0
      ? denominations
      : undefined;

    onSettle(selectedSettlement, paymentMethod, finalDenominations);
    setSelectedSettlement(null);
    setShowDenomination(false);
  };

  const fromFriend = selectedSettlement ? nameOf(selectedSettlement.from) : '';
  const toFriend = selectedSettlement ? nameOf(selectedSettlement.to) : '';
  const isReceiving = selectedSettlement?.to === 'USER';
  const settlementAmount = selectedSettlement?.amount || 0;

  return (
    <>
      {/* Main Settle Up Sheet */}
      <Sheet
        open={isOpen}
        onClose={onClose}
        title="Settle Up"
        description={`${settlements.length} pending settlement${settlements.length !== 1 ? 's' : ''}`}
        maxHeight="90vh"
      >
        {settlements.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-surface-900">All Settled!</h3>
            <p className="text-surface-500 mt-1">No pending settlements at the moment.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary */}
            <Card className="bg-primary-50 border-primary-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-primary-700">Total to Settle</p>
                    <p className="text-2xl font-bold text-primary-900">
                      {formatCurrency(settlements.reduce((sum, s) => sum + s.amount, 0))}
                    </p>
                  </div>
                  <Badge variant="primary">{settlements.length} Settlements</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Settlement List */}
            <div className="space-y-3">
              {settlements.map(settlement => {
                const from = settlement.from === 'USER' ? null : friendMap.get(settlement.from);
                const to = settlement.to === 'USER' ? null : friendMap.get(settlement.to);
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
                            <p className="text-sm text-surface-500">pays</p>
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
                          <Button size="sm" variant="primary" onClick={() => handleSettle(settlement)}>
                            Settle
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* WhatsApp Share */}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                const summary = generateSettlementSummary(settlements, friends);
                const url = `https://wa.me/?text=${encodeURIComponent(summary)}`;
                window.open(url, '_blank');
              }}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.466-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.148-.669-1.611-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378 9.86 9.86 0 01-1.378-5.031c0-5.425 4.414-9.839 9.839-9.839 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.898 6.988c0 5.425-4.414 9.839-9.839 9.839l-.005-.003z" />
              </svg>
              Share via WhatsApp
            </Button>
          </div>
        )}

        {/* Individual Settlement Sheet */}
        <Sheet
          open={!!selectedSettlement}
          onClose={() => setSelectedSettlement(null)}
          title="Confirm Settlement"
          description={selectedSettlement ? `${fromFriend} pays ${toFriend}` : ''}
          maxHeight="90vh"
        >
          <div className="space-y-5">
            {/* Amount Confirmation */}
            <Card className="bg-primary-50 border-primary-200">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-primary-700">Amount to Pay</p>
                    <p className="text-3xl font-bold text-primary-900">{formatCurrency(selectedSettlement?.amount || 0)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Payment Method */}
            <div>
              <h4 className="font-medium text-surface-900 mb-3">Payment Method</h4>
              <div className="grid grid-cols-4 gap-2">
                {(['CASH', 'BANK', 'CARD', 'ONLINE'] as const).map(method => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => { setPaymentMethod(method); setDenominations({}); }}
                    className={cn(
                      'py-3 rounded-xl font-medium transition-all',
                      paymentMethod === method
                        ? 'bg-primary-100 text-primary-700 border-2 border-primary-300'
                        : 'bg-surface-100 text-surface-600 hover:bg-surface-200'
                    )}
                  >
                    {method === 'CASH' && '💵 Cash'}
                    {method === 'BANK' && '🏦 Bank'}
                    {method === 'CARD' && '💳 Card'}
                    {method === 'ONLINE' && '🌐 Online'}
                  </button>
                ))}
              </div>
            </div>

            {/* Note */}
            <Input
              label="Note (optional)"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Settlement note"
            />

            {/* Cash Denomination */}
            {paymentMethod === 'CASH' && (
              <div className="pt-4 border-t border-surface-100">
                <Button 
                  variant={Object.keys(denominations).length > 0 ? 'primary' : 'outline'} 
                  className="w-full"
                  onClick={() => setShowDenomination(true)}
                >
                  {Object.keys(denominations).length > 0 
                    ? `Cash Breakdown Set (${formatCurrency(Object.entries(denominations).reduce((s, [d, c]) => s + Number(d) * (c || 0), 0))})`
                    : 'Set Cash Denominations'
                  }
                </Button>
              </div>
            )}

            {/* Confirm Button */}
            <Button variant="primary" className="w-full text-lg py-3" onClick={confirmSettle}>
              Confirm Settlement
            </Button>
          </div>
        </Sheet>

        {/* Denomination Input */}
        <DenominationInput
          amount={settlementAmount}
          pocket={pocket}
          mode={isReceiving ? 'income' : 'expense'}
          onChange={setDenominations}
          onConfirm={() => setShowDenomination(false)}
          isOpen={showDenomination}
          onClose={() => setShowDenomination(false)}
        />
      </Sheet>
    </>
  );
}