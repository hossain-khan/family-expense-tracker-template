import React, { useState } from 'react';
import { CategoryRule, TransactionType } from '../types/finance';
import { DEFAULT_CATEGORIES } from '../utils/categories';
import { X, Plus, Trash2, Tag, RefreshCw, ShieldCheck } from 'lucide-react';

interface RuleManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: CategoryRule[];
  onSaveRule: (rule: CategoryRule) => void;
  onDeleteRule: (id: string) => void;
  onReapplyRules: () => void;
}

export const RuleManagerModal: React.FC<RuleManagerModalProps> = ({
  isOpen,
  onClose,
  rules,
  onSaveRule,
  onDeleteRule,
  onReapplyRules,
}) => {
  const [pattern, setPattern] = useState('');
  const [category, setCategory] = useState('Groceries & Food');
  const [type, setType] = useState<TransactionType>('expense');
  const [matchType, setMatchType] = useState<'contains' | 'exact' | 'startsWith' | 'regex'>('contains');
  const [activeTab, setActiveTab] = useState<'custom' | 'system'>('custom');

  if (!isOpen) return null;

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pattern.trim()) return;

    const newRule: CategoryRule = {
      id: `custom-${Date.now()}`,
      pattern: pattern.trim(),
      category,
      type,
      matchType,
      priority: 10,
      source: 'custom',
    };

    onSaveRule(newRule);
    setPattern('');
  };

  const customRules = rules.filter(r => r.source === 'custom');
  const systemRules = rules.filter(r => r.source === 'system' || !r.source);

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-panel bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Auto-Categorization Rules</h2>
              <p className="text-xs text-slate-400">
                Manage pattern matching rules for instant automatic transaction grouping.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          <form
            onSubmit={handleAddRule}
            className="glass-card bg-slate-950/60 p-4 rounded-2xl border border-indigo-500/20 space-y-3"
          >
            <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-400" />
              Create New Matching Rule
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Pattern / Keyword</label>
                <input
                  type="text"
                  placeholder="e.g. GROCERY or UBER"
                  value={pattern}
                  onChange={e => setPattern(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Target Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {Object.keys(DEFAULT_CATEGORIES).map(cat => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Transaction Type</label>
                <select
                  value={type}
                  onChange={e => setType(e.target.value as TransactionType)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Match Type</label>
                <select
                  value={matchType}
                  onChange={e => setMatchType(e.target.value as 'contains' | 'exact' | 'startsWith' | 'regex')}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="contains">Contains Keyword</option>
                  <option value="startsWith">Starts With</option>
                  <option value="exact">Exact Match</option>
                  <option value="regex">Regex</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Save Rule
              </button>
            </div>
          </form>

          {/* Rule List Tabs */}
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('custom')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'custom' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Custom Rules ({customRules.length})
                </button>
                <button
                  onClick={() => setActiveTab('system')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'system' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Built-in Starter Rules ({systemRules.length})
                </button>
              </div>

              <button
                onClick={onReapplyRules}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 rounded-xl transition-all border border-indigo-500/30 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Re-apply Rules Now
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">Keyword / Pattern</th>
                    <th className="py-2.5 px-4 font-bold">Assigned Category</th>
                    <th className="py-2.5 px-4 font-bold">Type</th>
                    <th className="py-2.5 px-4 font-bold">Match</th>
                    <th className="py-2.5 px-4 font-bold text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(activeTab === 'custom' ? customRules : systemRules).map(rule => (
                    <tr key={rule.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-semibold text-white">{rule.pattern}</td>
                      <td className="py-2.5 px-4 text-indigo-300 font-medium">{rule.category}</td>
                      <td className="py-2.5 px-4 capitalize">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rule.type === 'income'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : rule.type === 'transfer'
                                ? 'bg-slate-700 text-slate-300'
                                : 'bg-rose-500/20 text-rose-400'
                          }`}
                        >
                          {rule.type || 'expense'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-400 font-mono text-[11px]">{rule.matchType}</td>
                      <td className="py-2.5 px-4 text-center">
                        {rule.source === 'custom' ? (
                          <button
                            onClick={() => onDeleteRule(rule.id)}
                            className="text-slate-400 hover:text-rose-400 p-1 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-600 text-[10px] font-mono flex items-center justify-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-slate-500" /> Built-in
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
