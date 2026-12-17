import { cn, formatCurrency } from '../../lib/utils';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { PocketInventory, FriendBalance } from '../../types';

interface NetWorthCardProps {
  pocket: PocketInventory;
  totalCash: number;
  assetsTotal: number;
  friendBalances: FriendBalance[];
}

export function NetWorthCard({ pocket, totalCash, assetsTotal, friendBalances }: NetWorthCardProps) {
  // Calculate amounts owed to/from friends
  const totalOwed = friendBalances.filter(b => b.totalOwed < 0).reduce((sum, b) => sum + Math.abs(b.totalOwed), 0);
  const totalOwe = friendBalances.filter(b => b.totalOwed > 0).reduce((sum, b) => sum + b.totalOwed, 0);
  
  // Net worth = Cash + Assets - What you owe + What others owe you
  const netWorth = totalCash + assetsTotal - totalOwe + totalOwed;

  return (
    <Card className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-800 border-0 text-white overflow-hidden">
      <CardContent className="p-5">
        {/* Net Worth Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-primary-100 text-sm font-medium">Net Worth</p>
            <p className="text-3xl font-bold tracking-tight mt-1">{formatCurrency(netWorth)}</p>
          </div>
          <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <div className="bg-white/10 rounded-xl p-3">
            <p className="text-primary-100 text-xs uppercase tracking-wider">Cash</p>
            <p className="font-mono font-semibold text-lg mt-0.5">{formatCurrency(totalCash)}</p>
            <p className="text-primary-200 text-xs mt-1">In pocket</p>
          </div>
          <div className="bg-white/10 rounded-xl p-3">
            <p className="text-primary-100 text-xs uppercase tracking-wider">Assets</p>
            <p className="font-mono font-semibold text-lg mt-0.5 text-emerald-300">{formatCurrency(assetsTotal)}</p>
            <p className="text-primary-200 text-xs mt-1">Non-cash</p>
          </div>
          <div className="bg-white/10 rounded-xl p-3">
            <p className="text-primary-100 text-xs uppercase tracking-wider">Owed to You</p>
            <p className="font-mono font-semibold text-lg mt-0.5 text-green-300">+{formatCurrency(totalOwed)}</p>
            <p className="text-primary-200 text-xs mt-1">Receivable</p>
          </div>
          <div className="bg-white/10 rounded-xl p-3">
            <p className="text-primary-100 text-xs uppercase tracking-wider">You Owe</p>
            <p className="font-mono font-semibold text-lg mt-0.5 text-red-300">-{formatCurrency(totalOwe)}</p>
            <p className="text-primary-200 text-xs mt-1">Payable</p>
          </div>
        </div>

        {/* Formula */}
        <div className="pt-3 border-t border-white/20">
          <p className="text-primary-100 text-xs font-mono text-center">
            {formatCurrency(totalCash)} + {formatCurrency(assetsTotal)} + {formatCurrency(totalOwed)} - {formatCurrency(totalOwe)} = <strong>{formatCurrency(netWorth)}</strong>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
