import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Transaction, TransactionType } from '../types/finance';
import { DEFAULT_CATEGORIES, getCategoryColor } from '../utils/categories';
import { formatCurrency, getCurrencySymbol } from '../utils/formatters';
import {
  Search,
  ArrowUpDown,
  Plus,
  Trash2,
  Edit3,
  Check,
  Tag,
  SlidersHorizontal,
  X,
  Calendar,
  DollarSign,
  FileText,
  Building2,
  CreditCard,
  UserCheck,
  FileSpreadsheet,
  Eye,
  EyeOff,
} from 'lucide-react';

interface TransactionTableProps {
  transactions: Transaction[];
  onUpdateCategory: (id: string, newCategory: string, newType?: TransactionType) => void;
  onEditTransaction: (updatedTx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onAddRuleFromDescription: (description: string, category: string, type: TransactionType) => void;
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => void;
  selectedCategory?: string | null;
  selectedMonth?: string;
  selectedAccount?: string;
  onClearCategoryFilter?: () => void;
}

const SOURCE_BADGE_THEMES = [
  {
    active: 'bg-indigo-600 text-white shadow-md',
    idle: 'bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/20',
    badge: 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-300',
    icon: 'text-indigo-400',
  },
  {
    active: 'bg-rose-600 text-white shadow-md',
    idle: 'bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20',
    badge: 'bg-rose-500/15 border border-rose-500/30 text-rose-300',
    icon: 'text-rose-400',
  },
  {
    active: 'bg-amber-600 text-white shadow-md',
    idle: 'bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20',
    badge: 'bg-amber-500/15 border border-amber-500/30 text-amber-300',
    icon: 'text-amber-400',
  },
  {
    active: 'bg-cyan-600 text-white shadow-md',
    idle: 'bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20',
    badge: 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-300',
    icon: 'text-cyan-400',
  },
  {
    active: 'bg-purple-600 text-white shadow-md',
    idle: 'bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20',
    badge: 'bg-purple-500/15 border border-purple-500/30 text-purple-300',
    icon: 'text-purple-400',
  },
];

const MANUAL_BADGE_THEME = {
  active: 'bg-emerald-600 text-white shadow-md',
  idle: 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20',
  badge: 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300',
  icon: 'text-emerald-400',
};

function getSourceTheme(sourceAccount: string) {
  const lower = (sourceAccount || '').toLowerCase();
  if (lower.includes('manual')) return MANUAL_BADGE_THEME;

  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = lower.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SOURCE_BADGE_THEMES[Math.abs(hash) % SOURCE_BADGE_THEMES.length];
}

function renderSourceIcon(sourceAccount: string, iconClass: string) {
  const lower = (sourceAccount || '').toLowerCase();
  if (lower.includes('manual')) return <UserCheck className={`w-3 h-3 ${iconClass} flex-shrink-0`} />;
  if (lower.includes('card') || lower.includes('visa') || lower.includes('mastercard') || lower.includes('amex')) {
    return <CreditCard className={`w-3 h-3 ${iconClass} flex-shrink-0`} />;
  }
  if (lower.includes('check') || lower.includes('saving') || lower.includes('bank')) {
    return <Building2 className={`w-3 h-3 ${iconClass} flex-shrink-0`} />;
  }
  return <FileSpreadsheet className={`w-3 h-3 ${iconClass} flex-shrink-0`} />;
}

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions = [],
  onUpdateCategory,
  onEditTransaction,
  onDeleteTransaction,
  onAddRuleFromDescription,
  onAddTransaction,
  selectedCategory,
  selectedMonth,
  selectedAccount,
  onClearCategoryFilter,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'excluded'>('all');
  const [sortField, setSortField] = useState<'date' | 'amount' | 'description'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string | null>(selectedCategory || null);
  const [activeMonthFilter, setActiveMonthFilter] = useState<string>(selectedMonth || 'all');

  React.useEffect(() => {
    setSourceFilter(selectedAccount || 'all');
  }, [selectedAccount]);

  React.useEffect(() => {
    setActiveCategoryFilter(selectedCategory || null);
  }, [selectedCategory]);

  React.useEffect(() => {
    if (selectedCategory && selectedMonth && selectedMonth !== 'all') {
      setActiveMonthFilter(selectedMonth);
    }
  }, [selectedCategory, selectedMonth]);

  // Dynamically discover all unique source accounts from loaded transactions
  const availableSources = useMemo(() => {
    const set = new Set<string>();
    (transactions || []).forEach(t => {
      if (t && t.sourceAccount) set.add(t.sourceAccount);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  // New Transaction Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDate, setNewDate] = useState(new Date().toISOString().substring(0, 10));
  const [newDesc, setNewDesc] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newCategory, setNewCategory] = useState('Shopping & Retail');
  const [newType] = useState<TransactionType>('expense');
  const [newIsExcluded, setNewIsExcluded] = useState(false);

  // Edit Modal State
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editIsExcluded, setEditIsExcluded] = useState(false);
  const [editNotes, setEditNotes] = useState('');

  // Inline Note Editing State
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [inlineNoteValue, setInlineNoteValue] = useState('');

  const currencySymbol = getCurrencySymbol();

  const filteredTransactions = useMemo(() => {
    return (transactions || [])
      .filter(t => {
        if (statusFilter === 'active' && t.isExcluded) return false;
        if (statusFilter === 'excluded' && !t.isExcluded) return false;

        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matchDesc = t.description.toLowerCase().includes(term);
          const matchCat = t.category.toLowerCase().includes(term);
          const matchSource = t.sourceAccount.toLowerCase().includes(term);
          if (!matchDesc && !matchCat && !matchSource) return false;
        }

        if (typeFilter !== 'all' && t.type !== typeFilter) return false;

        if (activeCategoryFilter && t.category !== activeCategoryFilter) return false;

        if (activeMonthFilter && activeMonthFilter !== 'all' && t.date) {
          if (!t.date.startsWith(activeMonthFilter)) return false;
        }

        if (sourceFilter !== 'all' && t.sourceAccount !== sourceFilter) return false;

        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'date') {
          cmp = a.date.localeCompare(b.date);
        } else if (sortField === 'amount') {
          cmp = a.amount - b.amount;
        } else if (sortField === 'description') {
          cmp = a.description.localeCompare(b.description);
        }
        return sortOrder === 'desc' ? -cmp : cmp;
      });
  }, [
    transactions,
    searchTerm,
    typeFilter,
    sourceFilter,
    statusFilter,
    activeCategoryFilter,
    activeMonthFilter,
    sortField,
    sortOrder,
  ]);

  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    Object.keys(DEFAULT_CATEGORIES).forEach(c => set.add(c));
    transactions.forEach(t => set.add(t.category));
    return Array.from(set).sort();
  }, [transactions]);

  const renderSourceBadge = (sourceAccount: string) => {
    const label = sourceAccount || 'Imported';
    const theme = getSourceTheme(label);
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium shadow-sm ${theme.badge}`}
      >
        {renderSourceIcon(label, theme.icon)}
        {label}
      </span>
    );
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmount);
    if (!newDesc.trim() || isNaN(amt) || amt <= 0) return;

    onAddTransaction({
      date: newDate,
      description: newDesc.trim(),
      amount: amt,
      category: newCategory,
      type: newType,
      sourceAccount: 'Manual Entry',
      sourceFile: 'Manual',
      isManualCategory: true,
      isExcluded: newIsExcluded,
    });

    setNewDesc('');
    setNewAmount('');
    setNewIsExcluded(false);
    setShowAddForm(false);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setEditDate(tx.date);
    setEditDesc(tx.description);
    setEditAmount(tx.amount.toString());
    setEditCategory(tx.category);
    setEditType(tx.type);
    setEditIsExcluded(Boolean(tx.isExcluded));
    setEditNotes(tx.notes || '');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const amt = parseFloat(editAmount);
    if (!editDesc.trim() || isNaN(amt) || amt <= 0 || !editDate) return;

    onEditTransaction({
      ...editingTx,
      date: editDate,
      description: editDesc.trim(),
      amount: amt,
      category: editCategory,
      type: editType,
      isExcluded: editIsExcluded,
      notes: editNotes.trim() || undefined,
      isManualCategory: true,
    });

    setEditingTx(null);
  };

  const handleSaveInlineNote = (tx: Transaction) => {
    onEditTransaction({ ...tx, notes: inlineNoteValue.trim() || undefined });
    setEditingNoteId(null);
    setInlineNoteValue('');
  };

  const handleToggleExclude = (tx: Transaction) => {
    onEditTransaction({
      ...tx,
      isExcluded: !tx.isExcluded,
      isManualCategory: true,
    });
  };

  return (
    <div className="glass-panel rounded-3xl p-6 shadow-2xl border border-slate-800/80 my-8">
      {/* Header controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-800/60">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-indigo-400" />
            Transaction Management
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            View, search, edit titles or dates, override categories, create rules, or add custom records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-lg shadow-indigo-900/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Dynamic Source Account Filter Pills */}
      {availableSources.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 bg-slate-900/60 p-2.5 rounded-2xl border border-slate-800/60 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-400 text-xs">
            <span className="font-semibold text-slate-300">Sources:</span>
            {availableSources.map(source => {
              const theme = getSourceTheme(source);
              const isSelected = sourceFilter === source;
              return (
                <button
                  key={source}
                  onClick={() => setSourceFilter(isSelected ? 'all' : source)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-medium transition-all cursor-pointer ${
                    isSelected ? theme.active : theme.idle
                  }`}
                >
                  {renderSourceIcon(source, isSelected ? 'text-white' : theme.icon)}
                  {source}
                </button>
              );
            })}

            {sourceFilter !== 'all' && (
              <button
                onClick={() => setSourceFilter('all')}
                className="text-slate-400 hover:text-white ml-2 underline text-[11px]"
              >
                Reset Source Filter
              </button>
            )}
          </div>
        </div>
      )}

      {/* Manual Add Transaction Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="glass-card bg-slate-900/80 p-4 rounded-2xl border border-indigo-500/30 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Date</label>
            <input
              type="date"
              value={newDate}
              onChange={e => setNewDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              required
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Description / Title</label>
            <input
              type="text"
              placeholder="e.g. Corner Coffee Roasters"
              value={newDesc}
              onChange={e => setNewDesc(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Amount ({currencySymbol})</label>
            <input
              type="number"
              step="0.01"
              placeholder="0.00"
              value={newAmount}
              onChange={e => setNewAmount(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">Category</label>
            <select
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-1.5 rounded-xl text-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search description, merchant, category..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500/60"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-xs">
          {(['all', 'income', 'expense', 'transfer'] as const).map(type => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1 rounded-lg font-medium capitalize transition-all cursor-pointer ${
                typeFilter === type ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-xs">
          {(['all', 'active', 'excluded'] as const).map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-lg font-medium capitalize transition-all cursor-pointer ${
                statusFilter === st ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st === 'all' ? 'All Status' : st === 'active' ? 'Active' : 'Excluded'}
            </button>
          ))}
        </div>

        <div className="w-full md:w-48">
          <select
            value={activeCategoryFilter || 'all'}
            onChange={e => {
              if (onClearCategoryFilter) onClearCategoryFilter();
              setActiveCategoryFilter(e.target.value === 'all' ? null : e.target.value);
            }}
            className="w-full bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500/60"
          >
            <option value="all">All Categories</option>
            {categoriesList.map(cat => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Filter Pill indicator */}
      {activeCategoryFilter && (
        <div className="mb-4 flex items-center gap-3 bg-indigo-500/20 border border-indigo-400/60 ring-1 ring-indigo-400/30 shadow-[0_0_22px_rgba(99,102,241,0.25)] px-3.5 py-2 rounded-xl text-xs text-indigo-100">
          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse shrink-0" aria-hidden="true" />
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-indigo-200 font-medium">Active Category Filter:</span>
            <strong className="px-2 py-0.5 rounded-md bg-indigo-500/30 border border-indigo-400/40 text-white font-semibold">
              {activeCategoryFilter}
            </strong>
            {activeMonthFilter && activeMonthFilter !== 'all' && (
              <>
                <span className="text-indigo-300">&bull;</span>
                <span className="text-indigo-200">
                  Month: <strong className="text-white">{activeMonthFilter}</strong>
                </span>
              </>
            )}
          </span>
          <button
            onClick={() => {
              if (onClearCategoryFilter) onClearCategoryFilter();
              setActiveCategoryFilter(null);
              setActiveMonthFilter('all');
            }}
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/50 text-rose-300 font-semibold transition-colors cursor-pointer"
          >
            × Clear
          </button>
        </div>
      )}

      {/* Transactions Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800/80">
        <table className="w-full text-left text-xs text-slate-300 border-collapse">
          <thead className="bg-slate-900/80 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
            <tr>
              <th
                onClick={() => {
                  setSortField('date');
                  setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                }}
                className="py-3 px-4 font-bold cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  Date
                  <ArrowUpDown className="w-3 h-3 text-slate-500" />
                </div>
              </th>
              <th
                onClick={() => {
                  setSortField('description');
                  setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                }}
                className="py-3 px-4 font-bold cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  Description / Title
                  <ArrowUpDown className="w-3 h-3 text-slate-500" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold">Source Account</th>
              <th className="py-3 px-4 font-bold">Category</th>
              <th
                onClick={() => {
                  setSortField('amount');
                  setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                }}
                className="py-3 px-4 font-bold text-right cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center justify-end gap-1">
                  Amount
                  <ArrowUpDown className="w-3 h-3 text-slate-500" />
                </div>
              </th>
              <th className="py-3 px-4 font-bold text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No matching transactions found.
                </td>
              </tr>
            ) : (
              filteredTransactions.map(tx => {
                const color = getCategoryColor(tx.category);
                const isExcluded = Boolean(tx.isExcluded);

                return (
                  <tr
                    key={tx.id}
                    className={`transition-colors group ${
                      isExcluded ? 'bg-slate-950/40 opacity-65 hover:bg-slate-900/60' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-300">{tx.date}</td>

                    <td
                      className={`py-3 px-4 font-medium max-w-[280px] ${
                        isExcluded ? 'text-slate-500 font-normal' : 'text-slate-100'
                      }`}
                    >
                      <div className={`truncate ${isExcluded ? 'line-through' : ''}`} title={tx.description}>
                        {tx.description}
                      </div>
                      {editingNoteId === tx.id ? (
                        <input
                          type="text"
                          value={inlineNoteValue}
                          onChange={e => setInlineNoteValue(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveInlineNote(tx);
                            } else if (e.key === 'Escape') {
                              setEditingNoteId(null);
                              setInlineNoteValue('');
                            }
                          }}
                          onBlur={() => handleSaveInlineNote(tx)}
                          placeholder="Add note (Enter to save, Esc to cancel)"
                          autoFocus
                          className="mt-1 w-full bg-slate-950 border border-indigo-500/60 rounded-lg px-2 py-0.5 text-[11px] text-slate-200 placeholder-slate-500 focus:outline-none"
                        />
                      ) : tx.notes ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(tx.id);
                            setInlineNoteValue(tx.notes || '');
                          }}
                          className="mt-0.5 text-[11px] text-indigo-300/90 hover:text-indigo-200 italic truncate max-w-full text-left block cursor-pointer"
                          title="Click to edit note"
                        >
                          Note: {tx.notes}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(tx.id);
                            setInlineNoteValue('');
                          }}
                          className="mt-0.5 text-[11px] text-slate-500 hover:text-indigo-300 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity block cursor-pointer"
                        >
                          + Add note
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {renderSourceBadge(tx.sourceAccount)}
                        {isExcluded && (
                          <span
                            className="inline-flex items-center gap-1 bg-slate-800/90 border border-slate-700/80 text-amber-300/90 px-2 py-0.5 rounded-md text-[11px] font-medium shadow-sm"
                            title="Excluded from financial calculations & charts"
                          >
                            <EyeOff className="w-3 h-3 text-amber-400 flex-shrink-0" />
                            Excluded
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={tx.category}
                        onChange={e => onUpdateCategory(tx.id, e.target.value)}
                        className={`bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-indigo-500 cursor-pointer font-medium ${
                          isExcluded ? 'text-slate-500 line-through' : 'text-white'
                        }`}
                        style={{ borderLeft: `3px solid ${color}` }}
                      >
                        {categoriesList.map(cat => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td
                      className={`py-3 px-4 whitespace-nowrap text-right font-mono font-bold ${
                        isExcluded
                          ? 'line-through text-slate-500 opacity-60'
                          : tx.type === 'income'
                            ? 'text-emerald-400'
                            : tx.type === 'transfer'
                              ? 'text-slate-400'
                              : 'text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleToggleExclude(tx)}
                          title={
                            isExcluded ? 'Include in financial calculations' : 'Exclude from financial calculations'
                          }
                          className={`p-1 rounded-lg transition-all cursor-pointer ${
                            isExcluded
                              ? 'text-amber-400 hover:bg-amber-500/20'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {isExcluded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => handleOpenEdit(tx)}
                          title="Edit transaction details"
                          className="p-1 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/20 transition-all cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => onAddRuleFromDescription(tx.description, tx.category, tx.type)}
                          title="Create auto-categorization rule from this merchant"
                          className="p-1 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/20 transition-all cursor-pointer"
                        >
                          <Tag className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => onDeleteTransaction(tx.id)}
                          title="Delete transaction"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500 font-mono">
        <span>
          Showing {filteredTransactions.length} of {transactions.length} transactions
        </span>
      </div>

      {/* Edit Transaction Modal */}
      {editingTx &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-[#090d16]/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="glass-panel w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-indigo-500/30">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-lg font-bold text-white">Edit Transaction</h3>
                </div>
                <button
                  onClick={() => setEditingTx(null)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" /> Transaction Date
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={e => setEditDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-400" /> Description / Merchant Title
                  </label>
                  <input
                    type="text"
                    value={editDesc}
                    onChange={e => setEditDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-indigo-400" /> Amount ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editAmount}
                      onChange={e => setEditAmount(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Flow Type</label>
                    <select
                      value={editType}
                      onChange={e => setEditType(e.target.value as TransactionType)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                      <option value="transfer">Transfer</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    {categoriesList.map(cat => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Notes (Optional)</label>
                  <input
                    type="text"
                    value={editNotes}
                    onChange={e => setEditNotes(e.target.value)}
                    placeholder="Add a personal memo or context..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <label className="flex items-center gap-3 bg-slate-900/60 border border-slate-800 p-3 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsExcluded}
                    onChange={e => setEditIsExcluded(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-200 block">
                      Exclude from Calculations &amp; Charts
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      Keeps the record visible in the table without affecting totals or Sankey flow.
                    </span>
                  </div>
                </label>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg transition-all flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
