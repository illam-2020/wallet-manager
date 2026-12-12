import { useMemo } from 'react';
import { cn, formatCurrency, formatDate } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { Transaction, Occasion, Friend } from '../../types';
import { CATEGORIES } from '../../types';

interface AnalyticsProps {
  transactions: Transaction[];
  occasions: Occasion[];
  friends: Friend[];
}

export function Analytics({ transactions, occasions, friends }: AnalyticsProps) {
  // Monthly data
  const monthlyData = useMemo(() => {
    const months: Record<string, { income: number; expense: number }> = {};
    
    transactions.forEach(tx => {
      const month = tx.date.slice(0, 7);
      if (!months[month]) months[month] = { income: 0, expense: 0 };
      if (tx.type === 'INCOME') months[month].income += tx.amount;
      else months[month].expense += tx.amount;
    });
    
    return Object.entries(months)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, data]) => ({
        month,
        label: new Date(month + '-01').toLocaleDateString('en-LK', { month: 'short', year: '2-digit' }),
        ...data,
        net: data.income - data.expense
      }));
  }, [transactions]);

  // Category breakdown
  const categoryData = useMemo(() => {
    const cats: Record<string, { income: number; expense: number; count: number }> = {};
    
    transactions.forEach(tx => {
      if (!cats[tx.category]) cats[tx.category] = { income: 0, expense: 0, count: 0 };
      if (tx.type === 'INCOME') cats[tx.category].income += tx.amount;
      else cats[tx.category].expense += tx.amount;
      cats[tx.category].count++;
    });
    
    return Object.entries(cats)
      .map(([category, data]) => ({
        category,
        ...data,
        total: data.income + data.expense
      }))
      .sort((a, b) => b.total - a.total);
  }, [transactions]);

  // Payment method breakdown
  const paymentMethodData = useMemo(() => {
    const methods: Record<string, number> = { CASH: 0, BANK: 0, CARD: 0, ONLINE: 0 };
    transactions.filter(t => t.type === 'EXPENSE').forEach(tx => {
      methods[tx.paymentMethod] = (methods[tx.paymentMethod] || 0) + tx.amount;
    });
    return Object.entries(methods).filter(([, v]) => v > 0);
  }, [transactions]);

  // Top spending occasions
  const occasionSpending = useMemo(() => {
    const occMap: Record<string, { title: string; total: number; count: number }> = {};
    
    transactions
      .filter(t => t.type === 'EXPENSE' && t.occasionId)
      .forEach(tx => {
        const occ = occasions.find(o => o.id === tx.occasionId);
        if (!occ) return;
        if (!occMap[tx.occasionId!]) occMap[tx.occasionId!] = { title: occ.title, total: 0, count: 0 };
        occMap[tx.occasionId!].total += tx.amount;
        occMap[tx.occasionId!].count++;
      });
    
    return Object.entries(occMap)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [transactions, occasions]);

  // Total stats
  const totalIncome = transactions.filter(t => t.type === 'INCOME').reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter(t => t.type === 'EXPENSE').reduce((sum, t) => sum + t.amount, 0);
  const avgMonthlyExpense = monthlyData.length > 0 
    ? monthlyData.reduce((sum, m) => sum + m.expense, 0) / monthlyData.length 
    : 0;

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Total Income</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(totalIncome)}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Total Expenses</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(totalExpense)}</p>
              </div>
              <div className="p-3 bg-red-100 rounded-xl">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Net Flow</p>
                <p className={cn('text-2xl font-bold', totalIncome - totalExpense >= 0 ? 'text-green-600' : 'text-red-600')}>
                  {formatCurrency(totalIncome - totalExpense)}
                </p>
              </div>
              <div className={cn('p-3 rounded-xl', totalIncome - totalExpense >= 0 ? 'bg-green-100' : 'bg-red-100')}>
                <svg className={cn('w-6 h-6', totalIncome - totalExpense >= 0 ? 'text-green-600' : 'text-red-600')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Avg Monthly Expense</p>
                <p className="text-2xl font-bold text-surface-900">{formatCurrency(avgMonthlyExpense)}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-xl">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Monthly Trend (Last 12 Months)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            {monthlyData.map((month, i) => {
              const maxVal = Math.max(...monthlyData.map(m => Math.max(m.income, m.expense)));
              const incomePct = maxVal > 0 ? (month.income / maxVal) * 100 : 0;
              const expensePct = maxVal > 0 ? (month.expense / maxVal) * 100 : 0;
              
              return (
                <div key={month.month} className="flex items-center gap-4">
                  <span className="text-sm text-surface-500 w-16">{month.label}</span>
                  <div className="flex-1 h-6 bg-surface-100 rounded-full overflow-hidden relative">
                    {month.income > 0 && (
                      <div className="absolute left-0 top-0 h-full bg-green-500 rounded-l-full transition-all" style={{ width: `${incomePct}%` }} />
                    )}
                    {month.expense > 0 && (
                      <div className="absolute right-0 top-0 h-full bg-red-500 rounded-r-full transition-all" style={{ width: `${expensePct}%` }} />
                    )}
                  </div>
                  <div className="flex gap-4 text-sm w-32">
                    <span className="text-green-600 font-mono">{month.income > 0 ? formatCurrency(month.income) : '-'}</span>
                    <span className="text-red-600 font-mono">{month.expense > 0 ? formatCurrency(month.expense) : '-'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Category Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            Spending by Category
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            {categoryData.filter(c => c.expense > 0).map(cat => {
              const maxExpense = Math.max(...categoryData.filter(c => c.expense > 0).map(c => c.expense));
              const pct = maxExpense > 0 ? (cat.expense / maxExpense) * 100 : 0;
              
              return (
                <div key={cat.category} className="flex items-center gap-3">
                  <Badge variant="primary" className="w-24 text-left">{cat.category}</Badge>
                  <div className="flex-1 h-3 bg-surface-100 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-sm font-mono text-red-600 w-20 text-right">{formatCurrency(cat.expense)}</span>
                  <span className="text-xs text-surface-500 w-16 text-right">{cat.count} txns</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Payment Method Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            Expenses by Payment Method
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 gap-4">
            {paymentMethodData.map(([method, amount]) => {
              const icons: Record<string, string> = { CASH: '💵', BANK: '🏦', CARD: '💳', ONLINE: '🌐' };
              return (
                <div key={method} className="p-4 bg-surface-50 rounded-xl text-center">
                  <span className="text-3xl">{icons[method]}</span>
                  <p className="font-medium text-surface-900 mt-1">{method}</p>
                  <p className="text-xl font-bold text-surface-900 mt-1">{formatCurrency(amount)}</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Top Occasions */}
      {occasionSpending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Top Spending Occasions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              {occasionSpending.map((occ, i) => (
                <div key={occ.id} className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center font-bold text-sm">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-medium text-surface-900">{occ.title}</p>
                      <p className="text-sm text-surface-500">{occ.count} transactions</p>
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-surface-900">{formatCurrency(occ.total)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transaction Count */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction Summary</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-4 bg-surface-50 rounded-xl">
              <p className="text-3xl font-bold text-surface-900">{transactions.length}</p>
              <p className="text-sm text-surface-500">Total Transactions</p>
            </div>
            <div className="p-4 bg-surface-50 rounded-xl">
              <p className="text-3xl font-bold text-green-600">{transactions.filter(t => t.type === 'INCOME').length}</p>
              <p className="text-sm text-surface-500">Income</p>
            </div>
            <div className="p-4 bg-surface-50 rounded-xl">
              <p className="text-3xl font-bold text-red-600">{transactions.filter(t => t.type === 'EXPENSE').length}</p>
              <p className="text-sm text-surface-500">Expenses</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}