import React, { useState } from 'react';
import { Transaction, TransactionType } from '../types/finance';
import { DEFAULT_CATEGORIES, QUICK_PICK_CATEGORIES, getCategoryColor } from '../utils/categories';
import { formatCurrency } from '../utils/formatters';
import { Sparkles, Check, ArrowRight, ArrowLeft, Tag, X } from 'lucide-react';

interface UncategorizedAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  uncategorizedTransactions: Transaction[];
  onUpdateCategory: (id: string, newCategory: string, newType?: TransactionType) => void;
  onAddRuleFromDescription: (description: string, category: string, type: TransactionType) => void;
}

export const UncategorizedAssistantModal: React.FC<UncategorizedAssistantModalProps> = ({
  isOpen,
  onClose,
  uncategorizedTransactions = [],
  onUpdateCategory,
  onAddRuleFromDescription,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>(QUICK_PICK_CATEGORIES[0] || 'Groceries & Food');
  const [createRule, setCreateRule] = useState<boolean>(true);

  if (!isOpen || uncategorizedTransactions.length === 0) return null;

  const currentTx = uncategorizedTransactions[Math.min(currentIndex, uncategorizedTransactions.length - 1)];

  const handleSaveAndNext = () => {
    if (!currentTx) return;

    onUpdateCategory(currentTx.id, selectedCategory, currentTx.type);

    if (createRule) {
      onAddRuleFromDescription(currentTx.description, selectedCategory, currentTx.type);
    }

    if (currentIndex < uncategorizedTransactions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handleSkip = () => {
    if (currentIndex < uncategorizedTransactions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#090d16]/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="glass-panel border border-amber-500/30 w-full max-w-xl rounded-3xl p-6 shadow-2xl relative overflow-hidden bg-slate-900/95">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Uncategorized Transaction Assistant
                <span className="bg-amber-500/20 text-amber-300 text-xs px-2.5 py-0.5 rounded-full font-mono font-bold">
                  {currentIndex + 1} of {uncategorizedTransactions.length}
                </span>
              </h3>
              <p className="text-xs text-slate-400">Review &amp; map unmatched transactions with automatic rules</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentTx && (
          <div className="my-6 bg-slate-950/80 border border-slate-800 p-5 rounded-2xl">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-mono">{currentTx.date}</span>
              <span className="bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full font-semibold">
                {currentTx.sourceAccount}
              </span>
            </div>

            <div className="text-lg font-bold text-white mb-2 truncate" title={currentTx.description}>
              {currentTx.description}
            </div>

            <div className="text-xl font-extrabold text-amber-400 font-mono">{formatCurrency(currentTx.amount)}</div>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="text-xs text-slate-300 font-semibold mb-2 block flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-indigo-400" />
              Select Category:
            </label>

            <div className="grid grid-cols-2 gap-2 mb-3">
              {QUICK_PICK_CATEGORIES.map(cat => {
                const isSelected = selectedCategory === cat;
                const catColor = getCategoryColor(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/20 text-white shadow-md'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: catColor }} />
                  </button>
                );
              })}
            </div>

            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/60"
            >
              {Object.keys(DEFAULT_CATEGORIES).map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-3 bg-slate-900/60 border border-slate-800/80 p-3 rounded-xl cursor-pointer hover:bg-slate-900 transition-colors">
            <input
              type="checkbox"
              checked={createRule}
              onChange={e => setCreateRule(e.target.checked)}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500"
            />
            <div>
              <span className="text-xs font-bold text-slate-200 block">
                Auto-Create Category Rule for Future Statements
              </span>
              <span className="text-[11px] text-slate-400 block">
                Creates a priority rule matching merchant keyword &quot;{currentTx?.description.split(/\s+/)[0]}&quot;
              </span>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-800">
          <button
            onClick={handleSkip}
            className="text-xs text-slate-400 hover:text-white px-3 py-2 rounded-xl transition-colors"
          >
            Skip this item
          </button>

          <div className="flex items-center gap-2">
            {currentIndex > 0 && (
              <button
                onClick={() => setCurrentIndex(prev => prev - 1)}
                className="px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 rounded-xl transition-colors flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            <button
              onClick={handleSaveAndNext}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              {currentIndex < uncategorizedTransactions.length - 1 ? 'Save & Next' : 'Save & Finish'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
