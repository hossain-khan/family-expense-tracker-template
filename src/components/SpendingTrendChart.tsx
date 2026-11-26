import React, { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Transaction } from '../types/finance';
import { formatAxisCurrency, formatCurrency } from '../utils/formatters';
import { TrendingUp } from 'lucide-react';

interface SpendingTrendChartProps {
  transactions: Transaction[];
}

export const SpendingTrendChart: React.FC<SpendingTrendChartProps> = ({ transactions = [] }) => {
  const chartData = useMemo(() => {
    const dailyMap: Record<string, number> = {};

    (transactions || []).forEach(t => {
      if (t.type === 'expense') {
        dailyMap[t.date] = (dailyMap[t.date] || 0) + t.amount;
      }
    });

    const sortedDates = Object.keys(dailyMap).sort((a, b) => a.localeCompare(b));
    let cumulative = 0;

    return sortedDates.map(date => {
      const amount = dailyMap[date];
      cumulative += amount;
      return {
        date,
        displayDate: date.substring(5), // MM-DD
        daily: amount,
        cumulative,
      };
    });
  }, [transactions]);

  if (chartData.length === 0) {
    return null;
  }

  return (
    <div className="glass-panel rounded-3xl p-6 shadow-xl border border-slate-800/80 my-6">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800/60">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-400" />
          <h3 className="text-lg font-bold text-white tracking-tight">Cumulative Spending Trend</h3>
        </div>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="spendingGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.6} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="displayDate" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={formatAxisCurrency}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900/95 border border-slate-700 p-3 rounded-xl shadow-2xl text-xs backdrop-blur-md font-mono">
                      <div className="font-bold text-white mb-1 font-sans">{data.date}</div>
                      <div className="text-purple-400">Daily: {formatCurrency(data.daily)}</div>
                      <div className="text-indigo-300 font-semibold mt-0.5">
                        Total So Far: {formatCurrency(data.cumulative)}
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area
              type="monotone"
              dataKey="cumulative"
              stroke="#8b5cf6"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#spendingGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
