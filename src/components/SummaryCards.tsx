import React, { useMemo } from 'react';
import { Transaction } from '../types/finance';
import { formatCurrency } from '../utils/formatters';
import { Wallet, ArrowUpRight, ArrowDownRight, PiggyBank, PieChart, CreditCard } from 'lucide-react';

interface SummaryCardsProps {
  transactions: Transaction[];
  showTransfers?: boolean;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ transactions = [], showTransfers = false }) => {
  const summary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    let transfers = 0;
    const expCategories: Record<string, number> = {};

    (transactions || []).forEach(t => {
      if (t.type === 'income') {
        income += t.amount;
      } else if (t.type === 'expense') {
        expenses += t.amount;
        expCategories[t.category] = (expCategories[t.category] || 0) + t.amount;
      } else if (t.type === 'transfer') {
        transfers += t.amount;
        if (showTransfers) {
          expenses += t.amount;
          expCategories[t.category] = (expCategories[t.category] || 0) + t.amount;
        }
      }
    });

    const netSavings = income - expenses;
    const savingsRate = income > 0 ? (netSavings / income) * 100 : 0;

    let topCategory = 'N/A';
    let topCatAmount = 0;
    Object.entries(expCategories).forEach(([cat, val]) => {
      if (val > topCatAmount) {
        topCategory = cat;
        topCatAmount = val;
      }
    });

    return {
      income,
      expenses,
      netSavings,
      savingsRate,
      topCategory,
      topCatAmount,
      count: transactions.length,
      transfers,
    };
  }, [transactions, showTransfers]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 my-6">
      {/* Card 1: Total Income */}
      <div className="glass-card glass-card-hover rounded-2xl p-5 border border-emerald-500/20 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-400 tracking-wider uppercase">Total Income</span>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold text-white font-mono">{formatCurrency(summary.income)}</div>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5 text-slate-500" />
            From deposits &amp; income
          </p>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Card 2: Total Expenses */}
      <div className="glass-card glass-card-hover rounded-2xl p-5 border border-rose-500/20 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-rose-400 tracking-wider uppercase">Total Expenses</span>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ArrowDownRight className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold text-white font-mono">{formatCurrency(summary.expenses)}</div>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
            <CreditCard className="w-3.5 h-3.5 text-slate-500" />
            {summary.count} transactions recorded
          </p>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-rose-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Card 3: Net Savings */}
      <div
        className={`glass-card glass-card-hover rounded-2xl p-5 border relative overflow-hidden ${
          summary.netSavings >= 0 ? 'border-indigo-500/20' : 'border-amber-500/20'
        }`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-xs font-semibold tracking-wider uppercase ${
              summary.netSavings >= 0 ? 'text-indigo-400' : 'text-amber-400'
            }`}
          >
            Net Savings
          </span>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              summary.netSavings >= 0
                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}
          >
            <PiggyBank className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className={`text-2xl font-bold font-mono ${summary.netSavings >= 0 ? 'text-white' : 'text-amber-400'}`}>
            {formatCurrency(summary.netSavings)}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Savings Rate: <span className="font-semibold text-slate-200">{summary.savingsRate.toFixed(1)}%</span>
          </p>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* Card 4: Top Expense Category */}
      <div className="glass-card glass-card-hover rounded-2xl p-5 border border-purple-500/20 relative overflow-hidden">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-purple-400 tracking-wider uppercase">Top Expense</span>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <PieChart className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-lg font-bold text-white truncate" title={summary.topCategory}>
            {summary.topCategory}
          </div>
          <p className="text-xs text-slate-400 mt-1 font-mono">{formatCurrency(summary.topCatAmount)}</p>
        </div>
        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
      </div>
    </div>
  );
};
