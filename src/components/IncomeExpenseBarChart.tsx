import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Transaction } from '../types/finance';
import { formatAxisCurrency, formatCurrency, formatMonthLabel } from '../utils/formatters';
import { BarChart3 } from 'lucide-react';

interface IncomeExpenseBarChartProps {
  transactions: Transaction[];
  showTransfers?: boolean;
}

export const IncomeExpenseBarChart: React.FC<IncomeExpenseBarChartProps> = ({
  transactions,
  showTransfers = false,
}) => {
  const chartData = useMemo(() => {
    const monthlyData: Record<string, { month: string; Income: number; Expense: number; Savings: number }> = {};

    transactions.forEach(t => {
      if (!showTransfers && t.type === 'transfer') return;

      const monthKey = t.date.substring(0, 7);
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { month: monthKey, Income: 0, Expense: 0, Savings: 0 };
      }

      if (t.type === 'income') {
        monthlyData[monthKey].Income += t.amount;
      } else if (t.type === 'expense') {
        monthlyData[monthKey].Expense += t.amount;
      }
    });

    return Object.values(monthlyData)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(item => ({
        ...item,
        monthLabel: formatMonthLabel(item.month, 'short'),
        Savings: Math.max(0, item.Income - item.Expense),
      }));
  }, [transactions, showTransfers]);

  if (chartData.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-6 h-full flex flex-col items-center justify-center text-slate-400 min-h-[300px]">
        <BarChart3 className="w-10 h-10 text-indigo-400 mb-2 opacity-50" />
        <p className="text-sm font-medium">No monthly data to compare</p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl p-6 shadow-xl border border-slate-800/80 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-400" />
          <h3 className="text-lg font-bold text-white tracking-tight">Monthly Income vs Expenses</h3>
        </div>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="monthLabel" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={formatAxisCurrency}
            />
            <Tooltip
              cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs backdrop-blur-md">
                      <div className="font-bold text-white mb-2 pb-1 border-b border-slate-800">{label}</div>
                      {payload.map((entry: { name?: string; color?: string; value?: number }) => (
                        <div key={entry.name} className="flex items-center justify-between gap-4 font-mono my-1">
                          <span className="flex items-center gap-1.5" style={{ color: entry.color }}>
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                            {entry.name}:
                          </span>
                          <span className="font-semibold text-slate-100">
                            {formatCurrency(entry.value || 0, { maximumFractionDigits: 0 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return null;
              }}
            />
            <Legend
              wrapperStyle={{ paddingTop: '15px', fontSize: '12px' }}
              formatter={value => <span className="text-slate-300 font-medium">{value}</span>}
            />
            <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
            <Bar dataKey="Expense" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={40} />
            <Bar dataKey="Savings" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
