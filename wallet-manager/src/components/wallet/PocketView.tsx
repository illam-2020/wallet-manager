import { useState } from 'react';
import { cn, formatCurrency } from '../../lib/utils';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DENOMINATIONS, NOTES, COINS, DENOMINATION_LABELS, DENOMINATION_TYPES, getDenominationColor, formatDenomination } from '../../lib/denomination';
import type { PocketInventory, DenominationKey } from '../../types';
import { Sheet } from '../ui/Sheet';

interface PocketViewProps {
  pocket: PocketInventory;
  total: number;
  onUpdateDenomination: (denomination: DenominationKey, count: number) => void;
}

export function PocketView({ pocket, total, onUpdateDenomination }: PocketViewProps) {
  const [showAudit, setShowAudit] = useState(false);
  const [auditValues, setAuditValues] = useState<PocketInventory>(pocket);

  const handleAuditSave = () => {
    Object.entries(auditValues).forEach(([denom, count]) => {
      onUpdateDenomination(Number(denom) as DenominationKey, count);
    });
    setShowAudit(false);
  };

  return (
    <div className="space-y-4">
      {/* Total Balance Card */}
      <Card className="bg-gradient-to-br from-primary-600 to-primary-700 border-0 text-white overflow-hidden">
        <CardContent className="p-6 pt-8 pb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-primary-100 text-sm font-medium">Total Cash in Pocket</p>
              <p className="text-4xl font-bold tracking-tight mt-1">{formatCurrency(total)}</p>
            </div>
            <div className="text-right">
              <p className="text-primary-100 text-sm">Notes & Coins</p>
              <p className="text-2xl font-bold mt-1">
                {Object.values(pocket).reduce((a, b) => a + b, 0)}
              </p>
            </div>
          </div>
          
          <div className="flex gap-3">
            <Button 
              variant="secondary" 
              size="sm" 
              onClick={() => { setAuditValues(pocket); setShowAudit(true); }}
              className="bg-white/20 text-white border-white/30 hover:bg-white/30"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Audit Pocket
            </Button>
            <Button 
              variant="secondary" 
              size="sm"
              onClick={() => { setAuditValues(pocket); setShowAudit(true); }}
              className="bg-white/20 text-white border-white/30 hover:bg-white/30"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Add Cash
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Denomination Breakdown */}
      <div className="space-y-4">
        {/* Notes Section */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-surface-900 flex items-center gap-2">
              <svg className="w-4 h-4 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Notes
            </h3>
            <Badge variant="primary">
              {formatCurrency(NOTES.reduce((sum, d) => sum + d * (pocket[d] || 0), 0))}
            </Badge>
          </div>
          
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {NOTES.map(denom => (
              <DenominationCard
                key={denom}
                denomination={denom}
                count={pocket[denom] || 0}
                onUpdate={onUpdateDenomination}
              />
            ))}
          </div>
        </div>

        {/* Coins Section */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-surface-900 flex items-center gap-2">
              <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Coins
            </h3>
            <Badge variant="warning">
              {formatCurrency(COINS.reduce((sum, d) => sum + d * (pocket[d] || 0), 0))}
            </Badge>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {COINS.map(denom => (
              <DenominationCard
                key={denom}
                denomination={denom}
                count={pocket[denom] || 0}
                onUpdate={onUpdateDenomination}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Audit Sheet */}
      <Sheet
        open={showAudit}
        onClose={() => setShowAudit(false)}
        title="Audit Pocket"
        description="Manually adjust the exact count of each denomination in your physical wallet"
        maxHeight="90vh"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
            <span className="text-sm font-medium text-surface-700">Total</span>
            <span className="text-lg font-bold text-primary-600">
              {formatCurrency(Object.entries(auditValues).reduce((sum, [d, c]) => sum + Number(d) * c, 0))}
            </span>
          </div>

          <div className="space-y-3 max-h-64 overflow-y-auto">
            {DENOMINATIONS.map(denom => (
              <AuditRow
                key={denom}
                denomination={denom}
                count={auditValues[denom] || 0}
                onChange={setAuditValues}
              />
            ))}
          </div>

          <div className="flex gap-3 pt-4 border-t border-surface-100">
            <Button variant="secondary" onClick={() => setShowAudit(false)} className="flex-1">
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAuditSave} className="flex-1">
              Save Audit
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

interface DenominationCardProps {
  denomination: DenominationKey;
  count: number;
  onUpdate: (denomination: DenominationKey, count: number) => void;
}

function DenominationCard({ denomination, count, onUpdate }: DenominationCardProps) {
  const isNote = DENOMINATION_TYPES[denomination] === 'note';
  const colorClass = getDenominationColor(denomination);
  const icon = isNote ? (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ) : (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );

  return (
    <button
      onClick={() => onUpdate(denomination, count + 1)}
      onContextMenu={(e) => { e.preventDefault(); onUpdate(denomination, Math.max(0, count - 1)); }}
      className={cn(
        'denomination-chip denomination-chip-active flex flex-col items-center gap-1.5 p-3',
        'touch-manipulation active:scale-[0.98] transition-transform',
        colorClass
      )}
      aria-label={`LKR ${DENOMINATION_LABELS[denomination]}: ${count} pieces. Tap to add, long-press/right-click to remove.`}
    >
      <div className="flex items-center gap-1">
        <span className="text-primary-600">{icon}</span>
        <span className="font-mono font-semibold text-base">{DENOMINATION_LABELS[denomination]}</span>
      </div>
      <span className="font-mono text-2xl font-bold text-primary-700">{count}</span>
      <span className="text-[10px] text-primary-500/80">
        {formatCurrency(denomination * count)}
      </span>
    </button>
  );
}

interface AuditRowProps {
  denomination: DenominationKey;
  count: number;
  onChange: React.Dispatch<React.SetStateAction<PocketInventory>>;
}

function AuditRow({ denomination, count, onChange }: AuditRowProps) {
  const isNote = DENOMINATION_TYPES[denomination] === 'note';
  const colorClass = getDenominationColor(denomination);
  const icon = isNote ? '💵' : '🪙';

  return (
    <div className={cn('flex items-center gap-3 p-3 rounded-xl', colorClass)}>
      <span className="text-2xl w-10 text-center">{icon}</span>
      <div className="flex-1">
        <p className="font-medium text-surface-900">LKR {DENOMINATION_LABELS[denomination]}</p>
        <p className="text-sm text-surface-500 font-mono">
          Value: {formatCurrency(denomination)} each
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(prev => ({ ...prev, [denomination]: Math.max(0, prev[denomination] - 1) }))}
          disabled={count <= 0}
          className="btn-ghost p-2 min-w-[40px] min-h-[40px]"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
          </svg>
        </button>
        <span className="font-mono text-xl font-bold text-surface-900 min-w-[48px] text-center">{count}</span>
        <button
          onClick={() => onChange(prev => ({ ...prev, [denomination]: prev[denomination] + 1 }))}
          className="btn-ghost p-2 min-w-[40px] min-h-[40px]"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
        <span className="text-sm text-surface-500 font-mono min-w-[60px] text-right">
          {formatCurrency(denomination * count)}
        </span>
      </div>
    </div>
  );
}