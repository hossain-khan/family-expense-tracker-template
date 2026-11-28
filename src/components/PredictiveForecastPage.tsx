import React, { useState, useMemo } from 'react';
import { Transaction } from '../types/finance';
import { getCategoryColor } from '../utils/categories';
import { formatAxisCurrency, formatCurrency, formatMonthLabel } from '../utils/formatters';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { TrendingUp, Calendar, PieChart as PieIcon, BarChart3, CheckSquare, Square, Target } from 'lucide-react';

interface PredictiveForecastPageProps {
  transactions: Transaction[];
}

export const PredictiveForecastPage: React.FC<PredictiveForecastPageProps> = ({ transactions = [] }) => {
  const availableMonths = useMemo(() => {
    const list = Array.isArray(transactions) ? transactions : [];
    const set = new Set<string>();
    list.forEach(t => {
      if (t && t.date && t.date.length >= 7) {
        set.add(t.date.substring(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const [selectedMonths, setSelectedMonths] = useState<string[]>(() => availableMonths);
  const [forecastHorizon, setForecastHorizon] = useState<number>(1);

  React.useEffect(() => {
    if (availableMonths.length > 0) {
      setSelectedMonths(prev => (prev.length === 0 ? availableMonths : prev));
    }
  }, [availableMonths]);

  const toggleMonth = (month: string) => {
    setSelectedMonths(prev =>
      prev.includes(month) ? prev.filter(m => m !== month) : [...prev, month].sort((a, b) => b.localeCompare(a))
    );
  };

  const selectAllMonths = () => setSelectedMonths([...availableMonths]);
  const selectLastNMonths = (n: number) => setSelectedMonths(availableMonths.slice(0, n));

  const forecastModel = useMemo(() => {
    const list = Array.isArray(transactions) ? transactions : [];
    const activeMonthsCount = selectedMonths.length || 1;

    const historicalTx = list.filter(t => t && t.date && selectedMonths.includes(t.date.substring(0, 7)));

    let totalIncome = 0;
    const categoryTotals: Record<string, number> = {};

    historicalTx.forEach(t => {
      if (t.type === 'income') {
        totalIncome += t.amount;
      } else if (t.type === 'expense') {
        categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
      }
    });

    const monthlyAvgIncome = totalIncome / activeMonthsCount;
    const projectedIncome = monthlyAvgIncome * forecastHorizon;

    const categoryPredictions = Object.entries(categoryTotals).map(([cat, total]) => {
      const monthlyAvg = total / activeMonthsCount;
      const projected = monthlyAvg * forecastHorizon;
      return {
        category: cat,
        monthlyAvg: Math.round(monthlyAvg * 100) / 100,
        projectedAmount: Math.round(projected * 100) / 100,
        color: getCategoryColor(cat),
      };
    });

    categoryPredictions.sort((a, b) => b.projectedAmount - a.projectedAmount);

    const projectedExpenseTotal = categoryPredictions.reduce((sum, item) => sum + item.projectedAmount, 0);
    const projectedNetSavings = projectedIncome - projectedExpenseTotal;
    const projectedSavingsRate = projectedIncome > 0 ? (projectedNetSavings / projectedIncome) * 100 : 0;

    const categoryDistribution = categoryPredictions.map(item => ({
      ...item,
      percentage: projectedExpenseTotal > 0 ? (item.projectedAmount / projectedExpenseTotal) * 100 : 0,
    }));

    return {
      activeMonthsCount,
      projectedIncome,
      projectedExpenseTotal,
      projectedNetSavings,
      projectedSavingsRate,
      categoryDistribution,
    };
  }, [transactions, selectedMonths, forecastHorizon]);

  const barChartHeight = Math.max(340, forecastModel.categoryDistribution.length * 32);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="glass-panel border border-indigo-500/30 rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-slate-900/80 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-indigo-500/15 border border-indigo-500/30 rounded-2xl text-indigo-400">
              <TrendingUp className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
                Predictive Expense Forecasting
                <span className="bg-indigo-500/20 text-indigo-300 text-xs px-3 py-1 rounded-full font-mono font-semibold">
                  Baseline Model
                </span>
              </h2>
              <p className="text-sm text-slate-300 max-w-2xl mt-1">
                Forecast future category spending distribution and net savings based on historical statement baselines.
              </p>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-2xl flex items-center gap-1 shrink-0">
            <button
              onClick={() => setForecastHorizon(1)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
                forecastHorizon === 1 ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              1 Month
            </button>
            <button
              onClick={() => setForecastHorizon(3)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
                forecastHorizon === 3 ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Quarter (3M)
            </button>
            <button
              onClick={() => setForecastHorizon(12)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all ${
                forecastHorizon === 12 ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Annual (12M)
            </button>
          </div>
        </div>
      </div>

      <div className="glass-panel border border-slate-800 rounded-3xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Calendar className="w-4 h-4 text-indigo-400" />
            <span>Select Baseline Historical Months for Prediction:</span>
            <span className="text-xs font-normal text-slate-400">
              ({selectedMonths.length} of {availableMonths.length} selected)
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={selectAllMonths}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition-colors"
            >
              All Months
            </button>
            {availableMonths.length >= 3 && (
              <button
                onClick={() => selectLastNMonths(3)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition-colors"
              >
                Last 3 Months
              </button>
            )}
            {availableMonths.length >= 6 && (
              <button
                onClick={() => selectLastNMonths(6)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold transition-colors"
              >
                Last 6 Months
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {availableMonths.map(month => {
            const isSelected = selectedMonths.includes(month);
            return (
              <button
                key={month}
                onClick={() => toggleMonth(month)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-500/20 text-white shadow-md'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {isSelected ? (
                  <CheckSquare className="w-4 h-4 text-indigo-400" />
                ) : (
                  <Square className="w-4 h-4 text-slate-600" />
                )}
                {formatMonthLabel(month, 'short')}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel border border-slate-800/80 rounded-2xl p-5 bg-slate-900/60">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Projected Income ({forecastHorizon}M)
          </span>
          <span className="text-2xl font-extrabold text-emerald-400 font-mono">
            {formatCurrency(forecastModel.projectedIncome)}
          </span>
          <span className="text-xs text-slate-400 block mt-1">
            Based on {formatCurrency(forecastModel.projectedIncome / forecastHorizon)} / mo
          </span>
        </div>

        <div className="glass-panel border border-slate-800/80 rounded-2xl p-5 bg-slate-900/60">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Projected Expenses ({forecastHorizon}M)
          </span>
          <span className="text-2xl font-extrabold text-rose-400 font-mono">
            {formatCurrency(forecastModel.projectedExpenseTotal)}
          </span>
          <span className="text-xs text-slate-400 block mt-1">
            Based on {formatCurrency(forecastModel.projectedExpenseTotal / forecastHorizon)} / mo
          </span>
        </div>

        <div className="glass-panel border border-slate-800/80 rounded-2xl p-5 bg-slate-900/60">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Projected Net Savings
          </span>
          <span
            className={`text-2xl font-extrabold font-mono ${
              forecastModel.projectedNetSavings >= 0 ? 'text-indigo-400' : 'text-rose-400'
            }`}
          >
            {formatCurrency(forecastModel.projectedNetSavings)}
          </span>
          <span className="text-xs text-slate-400 block mt-1">Net flow forecast</span>
        </div>

        <div className="glass-panel border border-slate-800/80 rounded-2xl p-5 bg-slate-900/60">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Projected Savings Rate
          </span>
          <span className="text-2xl font-extrabold text-purple-300 font-mono">
            {forecastModel.projectedSavingsRate.toFixed(1)}%
          </span>
          <span className="text-xs text-slate-400 block mt-1">Target wealth accumulation</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/60">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-bold text-white">Projected Category Breakdown</h3>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full">
              {forecastModel.categoryDistribution.length} Categories
            </span>
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-2">
            <div style={{ height: `${barChartHeight}px`, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={forecastModel.categoryDistribution} layout="vertical" margin={{ left: 10, right: 30 }}>
                  <XAxis type="number" stroke="#64748b" tickFormatter={formatAxisCurrency} />
                  <YAxis
                    dataKey="category"
                    type="category"
                    stroke="#94a3b8"
                    width={160}
                    tick={{ fontSize: 11, fill: '#cbd5e1' }}
                    interval={0}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs font-sans backdrop-blur-md">
                            <div className="flex items-center gap-2 font-bold text-white mb-1">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.color }} />
                              {data.category}
                            </div>
                            <div className="font-mono text-indigo-300 text-sm font-semibold">
                              {formatCurrency(data.projectedAmount)}
                            </div>
                            <div className="text-slate-400 mt-0.5">
                              {data.percentage.toFixed(1)}% of projected total
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="projectedAmount" radius={[0, 8, 8, 0]}>
                    {forecastModel.categoryDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="glass-panel border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/60">
            <div className="flex items-center gap-2">
              <PieIcon className="w-5 h-5 text-purple-400" />
              <h3 className="text-base font-bold text-white">Expense Distribution Share (%)</h3>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full">
              Total: {formatCurrency(forecastModel.projectedExpenseTotal)}
            </span>
          </div>

          <div className="h-[260px] w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={forecastModel.categoryDistribution}
                  dataKey="projectedAmount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  innerRadius={60}
                  paddingAngle={2}
                >
                  {forecastModel.categoryDistribution.map((entry, index) => (
                    <Cell key={`pie-cell-${index}`} fill={entry.color} stroke="rgba(15,23,42,0.8)" strokeWidth={1.5} />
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
                            {data.category}
                          </div>
                          <div className="font-mono text-indigo-300 text-sm font-semibold">
                            {formatCurrency(data.projectedAmount)}
                          </div>
                          <div className="text-slate-400 mt-0.5">{data.percentage.toFixed(1)}% of projected total</div>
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
              <span className="text-lg font-bold text-white font-mono mt-0.5">
                {forecastModel.categoryDistribution.length}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/60 max-h-[150px] overflow-y-auto space-y-1.5 pr-1">
            {forecastModel.categoryDistribution.map(item => (
              <div
                key={item.category}
                className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg hover:bg-slate-800/50 text-slate-300 transition-colors"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate">{item.category}</span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-slate-400">{item.percentage.toFixed(1)}%</span>
                  <span className="font-semibold text-slate-200">{formatCurrency(item.projectedAmount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-panel border border-slate-800 rounded-3xl p-6 shadow-xl">
        <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
          <Target className="w-5 h-5 text-indigo-400" />
          Category Expense Forecast Summary Table
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-900/80 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Historical Monthly Avg</th>
                <th className="py-3 px-4 font-bold text-white">Projected Forecast ({forecastHorizon}M)</th>
                <th className="py-3 px-4">% Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {forecastModel.categoryDistribution.map(item => (
                <tr key={item.category} className="hover:bg-slate-900/40 transition-colors">
                  <td className="py-3 px-4 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="font-semibold text-slate-100">{item.category}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">{formatCurrency(item.monthlyAvg)} / mo</td>
                  <td className="py-3 px-4 font-mono font-extrabold text-white">
                    {formatCurrency(item.projectedAmount)}
                  </td>
                  <td className="py-3 px-4 font-mono text-indigo-300 font-semibold">{item.percentage.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
