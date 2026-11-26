import React, { useMemo } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Transaction } from '../types/finance';
import { getCategoryColor } from '../utils/categories';
import { formatCurrency } from '../utils/formatters';
import { PieChart as PieIcon } from 'lucide-react';

interface ExpensePieChartProps {
  transactions: Transaction[];
  onSelectCategory?: (category: string | null) => void;
  selectedCategory?: string | null;
}

export const ExpensePieChart: React.FC<ExpensePieChartProps> = ({
  transactions = [],
  onSelectCategory,
  selectedCategory,
}) => {
  const chartData = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    let totalExp = 0;

    (transactions || []).forEach(t => {
      if (t.type === 'expense') {
        categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
        totalExp += t.amount;
      }
    });

    return Object.entries(categoryTotals)
      .map(([name, value]) => ({
        name,
        value,
        color: getCategoryColor(name),
        percentage: totalExp > 0 ? (value / totalExp) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [transactions]);

  const totalExpense = useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.value, 0);
  }, [chartData]);

  if (chartData.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-6 h-full flex flex-col items-center justify-center text-slate-400 min-h-[300px]">
        <PieIcon className="w-10 h-10 text-indigo-400 mb-2 opacity-50" />
        <p className="text-sm font-medium">No expense data to display</p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl p-6 shadow-xl border border-slate-800/80 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <PieIcon className="w-5 h-5 text-indigo-400" />
          <h3 className="text-lg font-bold text-white tracking-tight">Expenses by Category</h3>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700/50">
          Total: {formatCurrency(totalExpense)}
        </span>
      </div>

      <div className="h-[280px] w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={65}
              outerRadius={95}
              paddingAngle={3}
              dataKey="value"
              onClick={data => {
                if (onSelectCategory) {
                  onSelectCategory(selectedCategory === data.name ? null : data.name);
                }
              }}
              cursor="pointer"
            >
              {chartData.map(entry => (
                <Cell
                  key={`cell-${entry.name}`}
                  fill={entry.color}
                  stroke={selectedCategory === entry.name ? '#ffffff' : 'rgba(15,23,42,0.8)'}
                  strokeWidth={selectedCategory === entry.name ? 3 : 1.5}
                  opacity={selectedCategory && selectedCategory !== entry.name ? 0.4 : 1}
                  className="transition-all duration-200 hover:opacity-90"
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs font-sans backdrop-blur-md">
                      <div className="flex items-center gap-2 font-bold text-white mb-1">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.color }} />
                        {data.name}
                      </div>
                      <div className="font-mono text-indigo-300 text-sm font-semibold">
                        {formatCurrency(data.value)}
                      </div>
                      <div className="text-slate-400 mt-0.5">{data.percentage.toFixed(1)}% of total expenses</div>
                    </div>
                  );
                }
                return null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xs text-slate-400 font-medium">Categories</span>
          <span className="text-lg font-bold text-white font-mono mt-0.5">{chartData.length}</span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-800/60 max-h-[140px] overflow-y-auto space-y-1.5 pr-1">
        {chartData.map(item => (
          <div
            key={item.name}
            onClick={() => onSelectCategory?.(selectedCategory === item.name ? null : item.name)}
            className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg cursor-pointer transition-all ${
              selectedCategory === item.name
                ? 'bg-indigo-600/20 border border-indigo-500/40 text-white font-medium'
                : 'hover:bg-slate-800/50 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 truncate">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
              <span className="truncate">{item.name}</span>
            </div>
            <div className="flex items-center gap-3 font-mono">
              <span className="text-slate-400">{item.percentage.toFixed(1)}%</span>
              <span className="font-semibold text-slate-200">{formatCurrency(item.value)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
