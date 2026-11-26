import React, { useState, useMemo } from 'react';
import { Transaction } from '../types/finance';
import { Repeat, Calendar, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { getCategoryColor, RECURRING_DEFAULT_CATEGORIES } from '../utils/categories';
import { formatCurrency } from '../utils/formatters';

interface RecurringBillsCardProps {
  transactions: Transaction[];
  onSelectCategory?: (category: string) => void;
}

export interface RecurringBillItem {
  merchant: string;
  category: string;
  monthlyAmount: number;
  lastBilledDate: string;
  sourceAccount: string;
  occurrenceCount: number;
}

export const RecurringBillsCard: React.FC<RecurringBillsCardProps> = ({ transactions = [], onSelectCategory }) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const recurringData = useMemo(() => {
    const list = Array.isArray(transactions) ? transactions : [];
    const merchantMap: Record<
      string,
      {
        merchant: string;
        category: string;
        amounts: number[];
        dates: string[];
        sourceAccount: string;
      }
    > = {};

    list.forEach(t => {
      if (t.type !== 'expense') return;

      let cleanName = t.description;
      for (const pattern of APP_CONFIG.merchantCleanupPatterns) {
        cleanName = cleanName.replace(pattern, '');
      }
      cleanName = cleanName.replace(/\s{2,}/g, ' ').trim();

      const key = cleanName.toLowerCase();

      if (!merchantMap[key]) {
        merchantMap[key] = {
          merchant: cleanName,
          category: t.category,
          amounts: [],
          dates: [],
          sourceAccount: t.sourceAccount,
        };
      }
      merchantMap[key].amounts.push(t.amount);
      merchantMap[key].dates.push(t.date);
    });

    const recurringItems: RecurringBillItem[] = [];

    Object.values(merchantMap).forEach(item => {
      const isSubscriptionCategory = RECURRING_DEFAULT_CATEGORIES.includes(item.category);
      const distinctMonths = new Set(item.dates.map(d => d.substring(0, 7))).size;
      const isRecurring = isSubscriptionCategory ? distinctMonths >= 2 : distinctMonths >= 3;

      if (isRecurring) {
        const sortedDates = [...item.dates].sort((a, b) => b.localeCompare(a));
        const avgAmount = item.amounts.reduce((sum, a) => sum + a, 0) / item.amounts.length;

        recurringItems.push({
          merchant: item.merchant,
          category: item.category,
          monthlyAmount: Math.round(avgAmount * 100) / 100,
          lastBilledDate: sortedDates[0],
          sourceAccount: item.sourceAccount,
          occurrenceCount: item.amounts.length,
        });
      }
    });

    recurringItems.sort((a, b) => b.monthlyAmount - a.monthlyAmount);

    const totalMonthlyCommitment = recurringItems.reduce((acc, curr) => acc + curr.monthlyAmount, 0);

    return {
      items: recurringItems,
      totalMonthlyCommitment,
      totalAnnualCommitment: totalMonthlyCommitment * 12,
    };
  }, [transactions]);

  if (recurringData.items.length === 0) {
    return null;
  }

  return (
    <div className="glass-panel border border-slate-800/80 rounded-3xl p-6 mb-8 shadow-2xl backdrop-blur-xl transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          onClick={() => setIsExpanded(prev => !prev)}
          className="flex items-center gap-3 cursor-pointer group select-none"
        >
          <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-2xl text-purple-400 group-hover:bg-purple-500/20 transition-colors">
            <Repeat className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2 group-hover:text-purple-300 transition-colors">
              Subscriptions &amp; Recurring Bills
              <span className="bg-purple-500/20 text-purple-300 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                {recurringData.items.length} Detected
              </span>
            </h3>
            <p className="text-xs text-slate-400">Fixed monthly commitments &amp; recurring services</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 bg-slate-900/90 border border-slate-800 px-4 py-2 rounded-2xl">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">
                Fixed Monthly Commitment
              </span>
              <span className="text-base font-extrabold text-purple-300">
                {formatCurrency(recurringData.totalMonthlyCommitment)}
                <span className="text-xs text-slate-400 font-normal"> / mo</span>
              </span>
            </div>
            <div className="h-7 w-px bg-slate-800" />
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">
                Annual Cost
              </span>
              <span className="text-sm font-bold text-slate-300">
                {formatCurrency(recurringData.totalAnnualCommitment)}
              </span>
            </div>
          </div>

          <button
            onClick={() => setIsExpanded(prev => !prev)}
            className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-2xl transition-colors flex items-center gap-1 text-xs font-semibold"
            title={isExpanded ? 'Collapse recurring bills' : 'Expand recurring bills'}
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-4 h-4 text-purple-400" />
                <span className="hidden md:inline">Collapse</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4 text-purple-400" />
                <span className="hidden md:inline">Expand</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-800/80 animate-in fade-in duration-200">
          {recurringData.items.map((item, idx) => {
            const categoryColor = getCategoryColor(item.category);
            return (
              <div
                key={`${item.merchant}-${idx}`}
                className="bg-slate-900/60 border border-slate-800/80 hover:border-purple-500/40 p-4 rounded-2xl transition-all duration-200 hover:shadow-lg group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      className="truncate font-semibold text-sm text-slate-100 group-hover:text-purple-300 transition-colors"
                      title={item.merchant}
                    >
                      {item.merchant}
                    </span>
                    <span className="text-sm font-extrabold text-white font-mono whitespace-nowrap">
                      {formatCurrency(item.monthlyAmount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mb-3">
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: `${categoryColor}15`,
                        color: categoryColor,
                        border: `1px solid ${categoryColor}30`,
                      }}
                    >
                      {item.category}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{item.occurrenceCount}x billed</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-500" />
                    Last: {item.lastBilledDate}
                  </span>
                  {onSelectCategory && (
                    <button
                      onClick={() => onSelectCategory(item.category)}
                      className="text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-0.5 group/btn"
                    >
                      View
                      <ArrowRight className="w-3 h-3 transition-transform group-hover/btn:translate-x-0.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
