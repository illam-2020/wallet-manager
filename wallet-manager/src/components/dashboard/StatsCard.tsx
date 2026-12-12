import { cn, formatCurrency } from '../../lib/utils';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';

interface StatsCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  color: 'primary' | 'green' | 'red' | 'blue' | 'purple' | 'amber';
}

const colorClasses = {
  primary: 'bg-primary-500',
  green: 'bg-green-500',
  red: 'bg-red-500',
  blue: 'bg-blue-500',
  purple: 'bg-purple-500',
  amber: 'bg-amber-500'
};

const bgColorClasses = {
  primary: 'bg-primary-100',
  green: 'bg-green-100',
  red: 'bg-red-100',
  blue: 'bg-blue-100',
  purple: 'bg-purple-100',
  amber: 'bg-amber-100'
};

const textColorClasses = {
  primary: 'text-primary-600',
  green: 'text-green-600',
  red: 'text-red-600',
  blue: 'text-blue-600',
  purple: 'text-purple-600',
  amber: 'text-amber-600'
};

export function StatsCard({ title, value, icon, trend, color = 'primary' }: StatsCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-surface-500">{title}</p>
            <p className="text-2xl font-bold text-surface-900 mt-1">{formatCurrency(value)}</p>
            {trend && (
              <div className="flex items-center gap-1 mt-2">
                <span className={cn('text-xs font-medium', trend.value >= 0 ? 'text-green-600' : 'text-red-600')}>
                  {trend.value >= 0 ? '+' : ''}{formatCurrency(trend.value)}
                </span>
                <span className="text-xs text-surface-500">{trend.label}</span>
              </div>
            )}
          </div>
          <div className={cn('p-3 rounded-xl', bgColorClasses[color])}>
            <span className={cn('text-2xl', textColorClasses[color])}>{icon}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}