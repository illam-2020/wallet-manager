import { useMemo } from 'react';
import { cn, formatCurrency, formatDate } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { Transaction, Occasion, Friend, OccasionExpense, Prepayment, Category } from '../../types';
import { CATEGORIES } from '../../types';

interface FinancialOverviewProps {
  transactions: Transaction[];
  occasions: Occasion[];
  friends: Friend[];
  occasionExpenses: OccasionExpense[];
  prepayments: Prepayment[];
}

// Extended transaction type for unified income/expense data
interface UnifiedTransaction {
  id: string;
  date: string;
  amount: number;
  category: Category;
  paymentMethod: 'CASH' | 'BANK' | 'CARD' | 'ONLINE';
  note: string;
  occasionId?: string;
  friendId?: string;
  isIncome: boolean;
  source: 'regular' | 'prepayment' | 'settlement' | 'occasion-share';
}

export function FinancialOverview({ transactions, occasions, friends, occasionExpenses, prepayments }: FinancialOverviewProps) {
  // Calculate all income sources
  const incomeData = useMemo((): UnifiedTransaction[] => {
    const regularIncome: UnifiedTransaction[] = transactions
      .filter(t => t.type === 'INCOME' && t.category !== 'Friend Repayment')
      .map(t => ({
        id: t.id,
        date: t.date,
        amount: t.amount,
        category: t.category,
        paymentMethod: t.paymentMethod,
        note: t.note,
        occasionId: t.occasionId,
        friendId: t.friendId,
        isIncome: true,
        source: 'regular' as const
      }));
    
    // Prepayments received from friends (income)
    const prepaymentIncome: UnifiedTransaction[] = prepayments.map(p => ({
      id: p.id,
      date: p.date,
      amount: p.amount,
      category: 'Prepayment Received' as Category,
      paymentMethod: 'CASH' as const,
      note: p.note || 'Prepayment received',
      occasionId: p.occasionId,
      friendId: p.friendId,
      isIncome: true,
      source: 'prepayment' as const
    }));
    
    // Settlements received (Friend Repayment income)
    const settlementIncome: UnifiedTransaction[] = transactions
      .filter(t => t.type === 'INCOME' && t.category === 'Friend Repayment')
      .map(t => ({
        id: t.id,
        date: t.date,
        amount: t.amount,
        category: t.category,
        paymentMethod: t.paymentMethod,
        note: t.note,
        occasionId: t.occasionId,
        friendId: t.friendId,
        isIncome: true,
        source: 'settlement' as const
      }));
    
    return [...regularIncome, ...prepaymentIncome, ...settlementIncome];
  }, [transactions, prepayments]);

  // Calculate all expense sources
  const expenseData = useMemo((): UnifiedTransaction[] => {
    const regularExpenses: UnifiedTransaction[] = transactions
      .filter(t => t.type === 'EXPENSE' && t.category !== 'Friend Repayment')
      .map(t => ({
        id: t.id,
        date: t.date,
        amount: t.amount,
        category: t.category,
        paymentMethod: t.paymentMethod,
        note: t.note,
        occasionId: t.occasionId,
        friendId: t.friendId,
        isIncome: false,
        source: 'regular' as const
      }));
    
    // User's share of occasion expenses (when user paid or user's split)
    const userOccasionExpenses: UnifiedTransaction[] = occasionExpenses
      .filter(e => e.paidBy === 'USER' || e.splitAmong.includes('USER'))
      .map(e => {
        const isUserPayer = e.paidBy === 'USER';
        let userShare = 0;
        
        if (e.customSplits && e.customSplits['USER']) {
          userShare = e.customSplits['USER'];
        } else if (e.splitAmong.length > 0) {
          userShare = e.amount / e.splitAmong.length;
        }
        
        return {
          id: e.id,
          date: e.date,
          amount: userShare,
          category: 'Occasion Share' as Category,
          paymentMethod: 'CASH' as const,
          note: `${e.description} (${isUserPayer ? 'paid' : 'share'})`,
          occasionId: e.occasionId,
          friendId: undefined,
          isIncome: false,
          source: 'occasion-share' as const
        };
      });
    
    // Settlements paid (Friend Repayment expense)
    const settlementExpenses: UnifiedTransaction[] = transactions
      .filter(t => t.type === 'EXPENSE' && t.category === 'Friend Repayment')
      .map(t => ({
        id: t.id,
        date: t.date,
        amount: t.amount,
        category: t.category,
        paymentMethod: t.paymentMethod,
        note: t.note,
        occasionId: t.occasionId,
        friendId: t.friendId,
        isIncome: false,
        source: 'settlement' as const
      }));
    
    return [...regularExpenses, ...userOccasionExpenses, ...settlementExpenses];
  }, [transactions, occasionExpenses]);

  const allData = useMemo(() => [...incomeData, ...expenseData], [incomeData, expenseData]);

  // Monthly data
  const monthlyData = useMemo(() => {
    const months: Record<string, { income: number; expense: number }> = {};
    
    allData.forEach(tx => {
      const month = tx.date.slice(0, 7);
      if (!months[month]) months[month] = { income: 0, expense: 0 };
      if (tx.isIncome) months[month].income += tx.amount;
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
  }, [allData]);

  // Category breakdown
  const categoryData = useMemo(() => {
    const cats: Record<string, { income: number; expense: number; count: number }> = {};
    
    allData.forEach(tx => {
      const cat = tx.category || 'Other';
      if (!cats[cat]) cats[cat] = { income: 0, expense: 0, count: 0 };
      if (tx.isIncome) cats[cat].income += tx.amount;
      else cats[cat].expense += tx.amount;
      cats[cat].count++;
    });
    
    return Object.entries(cats)
      .map(([category, data]) => ({
        category,
        ...data,
        total: data.income + data.expense
      }))
      .sort((a, b) => b.total - a.total);
  }, [allData]);

  // Payment method breakdown
  const paymentMethodData = useMemo(() => {
    const methods: Record<string, { income: number; expense: number }> = { CASH: { income: 0, expense: 0 }, BANK: { income: 0, expense: 0 }, CARD: { income: 0, expense: 0 }, ONLINE: { income: 0, expense: 0 } };
    
    allData.forEach(tx => {
      if (methods[tx.paymentMethod]) {
        if (tx.isIncome) methods[tx.paymentMethod].income += tx.amount;
        else methods[tx.paymentMethod].expense += tx.amount;
      }
    });
    
    return Object.entries(methods).filter(([, v]) => v.income > 0 || v.expense > 0);
  }, [allData]);

  // Occasion spending breakdown
  const occasionSpending = useMemo(() => {
    const occMap: Record<string, { title: string; total: number; count: number; userPaid: number; userShare: number }> = {};
    
    occasionExpenses.forEach(e => {
      const occ = occasions.find(o => o.id === e.occasionId);
      if (!occ) return;
      if (!occMap[e.occasionId]) occMap[e.occasionId] = { title: occ.title, total: 0, count: 0, userPaid: 0, userShare: 0 };
      occMap[e.occasionId].total += e.amount;
      occMap[e.occasionId].count++;
      
      if (e.paidBy === 'USER') {
        occMap[e.occasionId].userPaid += e.amount;
      }
      
      let userShare = 0;
      if (e.customSplits && e.customSplits['USER']) {
        userShare = e.customSplits['USER'];
      } else if (e.splitAmong.includes('USER')) {
        userShare = e.amount / e.splitAmong.length;
      }
      occMap[e.occasionId].userShare += userShare;
    });
    
    return Object.entries(occMap)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.total - a.total);
  }, [occasionExpenses, occasions]);

  // Friend-wise breakdown
  const friendBreakdown = useMemo(() => {
    const friendMap = new Map(friends.map(f => [f.id, f]));
    const breakdown: Record<string, { name: string; income: number; expense: number; net: number }> = {};
    
    incomeData.forEach(tx => {
      if (tx.friendId) {
        const friend = friendMap.get(tx.friendId);
        if (!breakdown[tx.friendId]) breakdown[tx.friendId] = { name: friend?.name || tx.friendId, income: 0, expense: 0, net: 0 };
        breakdown[tx.friendId].income += tx.amount;
      }
    });
    
    expenseData.forEach(tx => {
      if (tx.friendId) {
        const friend = friendMap.get(tx.friendId);
        if (!breakdown[tx.friendId]) breakdown[tx.friendId] = { name: friend?.name || tx.friendId, income: 0, expense: 0, net: 0 };
        breakdown[tx.friendId].expense += tx.amount;
      }
    });
    
    // Add occasion expenses where friend paid or was split
    occasionExpenses.forEach(e => {
      if (e.paidBy !== 'USER') {
        const friend = friendMap.get(e.paidBy);
        if (friend && !breakdown[e.paidBy]) breakdown[e.paidBy] = { name: friend.name, income: 0, expense: 0, net: 0 };
        if (friend) breakdown[e.paidBy].income += e.amount;
      }
      e.splitAmong.forEach(pid => {
        if (pid !== 'USER') {
          const friend = friendMap.get(pid);
          if (friend && !breakdown[pid]) breakdown[pid] = { name: friend.name, income: 0, expense: 0, net: 0 };
          let share = 0;
          if (e.customSplits && e.customSplits[pid]) share = e.customSplits[pid];
          else if (e.splitAmong.length > 0) share = e.amount / e.splitAmong.length;
          if (friend) breakdown[pid].expense += share;
        }
      });
    });
    
    prepayments.forEach(p => {
      const friend = friendMap.get(p.friendId);
      if (friend && !breakdown[p.friendId]) breakdown[p.friendId] = { name: friend.name, income: 0, expense: 0, net: 0 };
      if (friend) breakdown[p.friendId].income += p.amount;
    });
    
    Object.keys(breakdown).forEach(id => {
      breakdown[id].net = breakdown[id].income - breakdown[id].expense;
    });
    
    return Object.entries(breakdown)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  }, [incomeData, expenseData, occasionExpenses, prepayments, friends]);

  // Total stats
  const totalIncome = incomeData.reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = expenseData.reduce((sum, t) => sum + t.amount, 0);
  const netFlow = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((netFlow / totalIncome) * 100).toFixed(1) : '0';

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
            <p className="text-xs text-surface-500 mt-2">{incomeData.length} transactions</p>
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
            <p className="text-xs text-surface-500 mt-2">{expenseData.length} transactions</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Net Flow</p>
                <p className={cn('text-2xl font-bold', netFlow >= 0 ? 'text-green-600' : 'text-red-600')}>
                  {formatCurrency(netFlow)}
                </p>
              </div>
              <div className={cn('p-3 rounded-xl', netFlow >= 0 ? 'bg-green-100' : 'bg-red-100')}>
                <svg className={cn('w-6 h-6', netFlow >= 0 ? 'text-green-600' : 'text-red-600')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
            <p className="text-xs text-surface-500 mt-2">{netFlow >= 0 ? 'Surplus' : 'Deficit'}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-surface-500">Savings Rate</p>
                <p className="text-2xl font-bold text-primary-600">{savingsRate}%</p>
              </div>
              <div className="p-3 bg-primary-100 rounded-xl">
                <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="text-xs text-surface-500 mt-2">of income saved</p>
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
            Income & Expenses by Category
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            {categoryData.filter(c => c.expense > 0 || c.income > 0).map(cat => {
              const maxVal = Math.max(...categoryData.map(c => Math.max(c.income, c.expense)));
              const incomePct = maxVal > 0 ? (cat.income / maxVal) * 100 : 0;
              const expensePct = maxVal > 0 ? (cat.expense / maxVal) * 100 : 0;
              
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center gap-3">
                    <Badge variant="primary" className="w-28 text-left">{cat.category}</Badge>
                    <div className="flex-1 h-3 bg-surface-100 rounded-full overflow-hidden relative">
                      {cat.income > 0 && (
                        <div className="absolute left-0 top-0 h-full bg-green-500 rounded-l-full transition-all" style={{ width: `${incomePct}%` }} />
                      )}
                      {cat.expense > 0 && (
                        <div className="absolute right-0 top-0 h-full bg-red-500 rounded-r-full transition-all" style={{ width: `${expensePct}%` }} />
                      )}
                    </div>
                    <span className="text-sm font-mono text-green-600 w-20 text-right">{cat.income > 0 ? formatCurrency(cat.income) : '-'}</span>
                    <span className="text-sm font-mono text-red-600 w-20 text-right">{cat.expense > 0 ? formatCurrency(cat.expense) : '-'}</span>
                    <span className="text-xs text-surface-500 w-16 text-right">{cat.count} txns</span>
                  </div>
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
            By Payment Method
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 gap-4">
            {paymentMethodData.map(([method, amounts]) => {
              const icons: Record<string, string> = { CASH: '💵', BANK: '🏦', CARD: '💳', ONLINE: '🌐' };
              return (
                <div key={method} className="p-4 bg-surface-50 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{icons[method]}</span>
                    <p className="font-medium text-surface-900">{method}</p>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-green-600">Income</span>
                      <span className="font-mono text-green-600">{formatCurrency(amounts.income)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-red-600">Expense</span>
                      <span className="font-mono text-red-600">{formatCurrency(amounts.expense)}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-surface-200">
                      <span className="font-medium">Net</span>
                      <span className="font-mono" style={{ color: amounts.income - amounts.expense >= 0 ? '#16a34a' : '#dc2626' }}>
                        {formatCurrency(amounts.income - amounts.expense)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Occasion Spending */}
      {occasionSpending.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Occasion Spending
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3">
              {occasionSpending.map((occ, i) => (
                <div key={occ.id} className="p-3 bg-surface-50 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center font-bold text-sm">
                        {i + 1}
                      </span>
                      <div>
                        <p className="font-medium text-surface-900">{occ.title}</p>
                        <p className="text-sm text-surface-500">{occ.count} expenses</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-surface-900">Total: {formatCurrency(occ.total)}</p>
                      <p className="text-xs text-surface-500">Your share: {formatCurrency(occ.userShare)}</p>
                      {occ.userPaid > 0 && (
                        <p className="text-xs text-blue-600">You paid: {formatCurrency(occ.userPaid)}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Friend Breakdown */}
      {friendBreakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Friend-wise Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {friendBreakdown.map(friend => (
                <div key={friend.id} className="p-3 bg-surface-50 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center font-bold text-sm">
                        {friend.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-medium text-surface-900">{friend.name}</p>
                        <p className="text-sm text-surface-500">
                          Income: {formatCurrency(friend.income)} · Expense: {formatCurrency(friend.expense)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={cn('font-mono font-semibold', friend.net >= 0 ? 'text-green-600' : 'text-red-600')}>
                        {friend.net >= 0 ? '+' : ''}{formatCurrency(friend.net)}
                      </p>
                      <p className="text-xs text-surface-500">
                        {friend.net >= 0 ? 'They owe you' : 'You owe them'}
                      </p>
                    </div>
                  </div>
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
              <p className="text-3xl font-bold text-surface-900">{incomeData.length + expenseData.length}</p>
              <p className="text-sm text-surface-500">Total Transactions</p>
            </div>
            <div className="p-4 bg-surface-50 rounded-xl">
              <p className="text-3xl font-bold text-green-600">{incomeData.length}</p>
              <p className="text-sm text-surface-500">Income</p>
            </div>
            <div className="p-4 bg-surface-50 rounded-xl">
              <p className="text-3xl font-bold text-red-600">{expenseData.length}</p>
              <p className="text-sm text-surface-500">Expenses</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
