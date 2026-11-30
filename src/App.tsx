import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { DropZone } from './components/DropZone';
import { SummaryCards } from './components/SummaryCards';
import { SankeyDiagram } from './components/SankeyDiagram';
import { ExpensePieChart } from './components/ExpensePieChart';
import { SpendingTrendChart } from './components/SpendingTrendChart';
import { TransactionTable } from './components/TransactionTable';
import { RuleManagerModal } from './components/RuleManagerModal';
import { RecurringBillsCard } from './components/RecurringBillsCard';
import { UncategorizedAssistantModal } from './components/UncategorizedAssistantModal';
import { PredictiveForecastPage } from './components/PredictiveForecastPage';
import { Footer } from './components/Footer';
import { ToastContainer, ToastMessage } from './components/Toast';

import { APP_CONFIG } from './config/appConfig';
import { Transaction, CategoryRule, TransactionType } from './types/finance';
import { categorizeTransaction, DEFAULT_RULES, getCustomRules, saveCustomRules } from './utils/categorizer';
import { getSampleData } from './utils/sampleData';
import { getAvailableAccounts, filterTransactionsByAccountAndMonth } from './utils/transactionFilters';
import {
  fetchInitialData,
  syncTransactionsToD1,
  syncEditTransactionToD1,
  deleteTransactionFromD1,
  syncLoadedFilesToD1,
  syncCustomRuleToD1,
  deleteCustomRuleFromD1,
  clearAllDataInD1,
} from './utils/api';
import { Sparkles, ArrowRight } from 'lucide-react';

const LOCAL_STORAGE_TX_KEY = `${APP_CONFIG.storageKeyPrefix}_transactions`;
const LOCAL_STORAGE_FILES_KEY = `${APP_CONFIG.storageKeyPrefix}_files`;

const DEFAULT_DEMO_MODE = typeof __DEMO_MODE__ !== 'undefined' && __DEMO_MODE__;

export function App({ demoMode = DEFAULT_DEMO_MODE }: { demoMode?: boolean } = {}) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadedFiles, setLoadedFiles] = useState<{ fileName: string; count: number; accountName: string }[]>([]);
  const [customRules, setCustomRules] = useState<CategoryRule[]>([]);
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [isUncategorizedModalOpen, setIsUncategorizedModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'forecast'>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hasLoadedInitialData, setHasLoadedInitialData] = useState(false);
  const transactionsSectionRef = useRef<HTMLDivElement>(null);
  const transactionsRef = useRef<Transaction[]>(transactions);
  const loadedFilesRef = useRef<{ fileName: string; count: number; accountName: string }[]>(loadedFiles);
  transactionsRef.current = transactions;
  loadedFilesRef.current = loadedFiles;

  const addToast = useCallback(
    (type: 'success' | 'info' | 'warning', title: string, message: string, action?: ToastMessage['action']) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      setToasts(prev => [...prev.slice(-3), { id, type, title, message, action }]);
    },
    []
  );

  const scrollToTransactions = useCallback(() => {
    transactionsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCategoryFilterSelect = useCallback(
    (category: string | null, context?: { isFullscreen?: boolean }) => {
      setSelectedCategory(category);
      if (!category) return;

      if (context?.isFullscreen) {
        addToast(
          'info',
          'Category Filter Applied',
          `Filtering by "${category}". Exit fullscreen to view transactions.`
        );
      } else {
        addToast('info', 'Category Filter Applied', `Showing transactions for "${category}".`, {
          label: 'View Transactions ↓',
          onClick: scrollToTransactions,
        });
      }
    },
    [addToast, scrollToTransactions]
  );

  const handleDismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Initial Load: D1 is the authoritative source of truth when deployed, fallback to localStorage locally
  useEffect(() => {
    async function loadData() {
      const remote = await fetchInitialData();
      if (remote) {
        setTransactions(remote.transactions);
        setLoadedFiles(remote.files);
        if (remote.rules.length > 0) {
          setCustomRules(remote.rules);
          saveCustomRules(remote.rules);
        }

        if (remote.transactions.length > 0) {
          localStorage.setItem(LOCAL_STORAGE_TX_KEY, JSON.stringify(remote.transactions));
          localStorage.setItem(LOCAL_STORAGE_FILES_KEY, JSON.stringify(remote.files));
        } else {
          localStorage.removeItem(LOCAL_STORAGE_TX_KEY);
          localStorage.removeItem(LOCAL_STORAGE_FILES_KEY);
        }
        setHasLoadedInitialData(true);
        return;
      }

      try {
        const localRules = getCustomRules();
        setCustomRules(localRules);

        const savedTx = localStorage.getItem(LOCAL_STORAGE_TX_KEY);
        const savedFiles = localStorage.getItem(LOCAL_STORAGE_FILES_KEY);

        if (savedTx && savedFiles) {
          const rawTxList = JSON.parse(savedTx);
          const parsedFiles = JSON.parse(savedFiles);

          if (Array.isArray(rawTxList) && Array.isArray(parsedFiles)) {
            const updatedTxList = rawTxList.map(t => {
              if (!t || t.isManualCategory) return t;
              const isIncomeHint = t.type === 'income';
              const { category, type } = categorizeTransaction(
                t.description || '',
                t.amount || 0,
                isIncomeHint,
                localRules || []
              );
              return { ...t, category, type };
            });
            setTransactions(updatedTxList);
            setLoadedFiles(parsedFiles);
          }
        } else if (demoMode) {
          const { transactions: sampleTx, files } = getSampleData(localRules || []);
          setTransactions(sampleTx);
          setLoadedFiles(files);
        }
      } catch (e) {
        console.error('Failed loading local state:', e);
      } finally {
        setHasLoadedInitialData(true);
      }
    }

    loadData();
  }, [demoMode]);

  // Sync transactions and files with localStorage cache after initial load completes
  useEffect(() => {
    if (!hasLoadedInitialData) return;
    try {
      if (transactions.length > 0) {
        localStorage.setItem(LOCAL_STORAGE_TX_KEY, JSON.stringify(transactions));
        localStorage.setItem(LOCAL_STORAGE_FILES_KEY, JSON.stringify(loadedFiles));
      } else {
        localStorage.removeItem(LOCAL_STORAGE_TX_KEY);
        localStorage.removeItem(LOCAL_STORAGE_FILES_KEY);
      }
    } catch (e) {
      console.error('Failed to update localStorage cache:', e);
    }
  }, [transactions, loadedFiles, hasLoadedInitialData]);

  // Active transactions (excluding entries marked as isExcluded)
  const activeTransactions = useMemo(() => {
    const list = Array.isArray(transactions) ? transactions : [];
    return list.filter(t => t && !t.isExcluded);
  }, [transactions]);

  // Extract uncategorized transactions for review assistant
  const uncategorizedTransactions = useMemo(() => {
    return activeTransactions.filter(t => t.category === 'Uncategorized Expense');
  }, [activeTransactions]);

  // Combined rules list for RuleManagerModal (custom + built-in)
  const allRules = useMemo(() => [...customRules, ...DEFAULT_RULES], [customRules]);

  // Load Sample Data Handler (Syncs to D1 + Local Storage)
  const handleLoadSampleData = async () => {
    const { transactions: sampleTx, files } = getSampleData(customRules);
    setTransactions(sampleTx);
    setLoadedFiles(files);
    setSelectedCategory(null);
    setSelectedMonth('all');
    setSelectedAccount('all');

    await syncTransactionsToD1(sampleTx);
    await syncLoadedFilesToD1(files);
  };

  // Add new file transactions
  const handleTransactionsLoaded = async (
    newTxList: Transaction[],
    fileName: string,
    accountNameOverride?: string,
    enrichedCount = 0
  ) => {
    const accountName = accountNameOverride || newTxList[0]?.sourceAccount || 'Imported Account';

    const prevTransactions = transactionsRef.current;
    const existingIds = new Set(prevTransactions.map(t => t.id));
    const filteredNew = newTxList.filter(t => !existingIds.has(t.id));
    const newCount = filteredNew.length;
    const dupCount = newTxList.length - filteredNew.length;
    const nextTransactions = [...filteredNew, ...prevTransactions].sort((a, b) => b.date.localeCompare(a.date));
    transactionsRef.current = nextTransactions;
    setTransactions(nextTransactions);

    const updatedFilesList = [
      ...loadedFilesRef.current.filter(f => f.fileName !== fileName),
      { fileName, count: newTxList.length, accountName },
    ];
    loadedFilesRef.current = updatedFilesList;
    setLoadedFiles(updatedFilesList);

    if (enrichedCount > 0) {
      const summaryParts = [
        `Matched & reconciled ${enrichedCount} cross-statement transaction${enrichedCount !== 1 ? 's' : ''}`,
        newCount > 0 ? `added ${newCount} new` : '',
        dupCount > 0 ? `skipped ${dupCount} duplicate${dupCount !== 1 ? 's' : ''}` : '',
      ].filter(Boolean);

      addToast('success', 'Enriched & Imported', `${summaryParts.join(', ')} from ${fileName}.`);
    } else if (dupCount > 0 && newCount > 0) {
      addToast(
        'info',
        'Import Complete',
        `Added ${newCount} new transaction${newCount !== 1 ? 's' : ''} from ${fileName}. Skipped ${dupCount} duplicate${dupCount !== 1 ? 's' : ''}.`
      );
    } else if (dupCount > 0 && newCount === 0) {
      addToast(
        'warning',
        'All Duplicates Skipped',
        `All ${dupCount} transaction${dupCount !== 1 ? 's' : ''} in ${fileName} already exist. No new data was added.`
      );
    } else if (newCount > 0) {
      addToast(
        'success',
        'Import Successful',
        `Added ${newCount} transaction${newCount !== 1 ? 's' : ''} from ${fileName}.`
      );
    }

    await syncTransactionsToD1(newTxList);
    await syncLoadedFilesToD1(updatedFilesList);
  };

  // Remove a single loaded statement file and its transactions
  const handleRemoveFile = async (fileName: string) => {
    const removedTxs = transactions.filter(t => t.sourceFile === fileName);
    const remainingTxs = transactions.filter(t => t.sourceFile !== fileName);
    const remainingFiles = loadedFiles.filter(f => f.fileName !== fileName);

    setTransactions(remainingTxs);
    setLoadedFiles(remainingFiles);

    if (selectedAccount !== 'all' && !remainingTxs.some(t => t.sourceAccount === selectedAccount)) {
      setSelectedAccount('all');
    }
    if (remainingTxs.length === 0 && remainingFiles.length === 0) {
      setSelectedCategory(null);
      setSelectedMonth('all');
      await clearAllDataInD1();
    } else {
      await Promise.all(removedTxs.map(t => deleteTransactionFromD1(t.id)));
      await syncLoadedFilesToD1(remainingFiles);
    }
  };

  // Reset / Clear All
  const handleClearAll = async () => {
    setTransactions([]);
    setLoadedFiles([]);
    setSelectedCategory(null);
    setSelectedMonth('all');
    setSelectedAccount('all');
    localStorage.removeItem(LOCAL_STORAGE_TX_KEY);
    localStorage.removeItem(LOCAL_STORAGE_FILES_KEY);

    await clearAllDataInD1();
  };

  // Manual Category Override
  const handleUpdateCategory = async (id: string, newCategory: string, newType?: TransactionType) => {
    const target = transactionsRef.current.find(t => t.id === id);
    if (!target) return;

    const updatedTarget: Transaction = {
      ...target,
      category: newCategory,
      type: newType || target.type,
      isManualCategory: true,
    };

    const nextTransactions = transactionsRef.current.map(t => (t.id === id ? updatedTarget : t));
    transactionsRef.current = nextTransactions;
    setTransactions(nextTransactions);

    await syncEditTransactionToD1(updatedTarget);
  };

  // Full Transaction Edit Handler
  const handleEditTransaction = async (updatedTx: Transaction) => {
    const target = { ...updatedTx, isManualCategory: true };
    setTransactions(prev =>
      prev.map(t => (t.id === target.id ? target : t)).sort((a, b) => b.date.localeCompare(a.date))
    );

    await syncEditTransactionToD1(target);
  };

  // Delete single transaction
  const handleDeleteTransaction = async (id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
    await deleteTransactionFromD1(id);
  };

  // Re-apply all rules across all transactions
  const reapplyRulesToTransactions = useCallback((rulesList: CategoryRule[]) => {
    setTransactions(prev =>
      prev.map(t => {
        if (t.isManualCategory) return t;
        const isIncomeHint = t.type === 'income';
        const { category, type } = categorizeTransaction(t.description, t.amount, isIncomeHint, rulesList);
        return { ...t, category, type };
      })
    );
  }, []);

  // Add custom rule and save
  const handleSaveRule = async (rule: CategoryRule) => {
    const updated = [rule, ...customRules];
    setCustomRules(updated);
    saveCustomRules(updated);
    reapplyRulesToTransactions(updated);

    await syncCustomRuleToD1(rule);
  };

  const handleDeleteRule = async (ruleId: string) => {
    const updated = customRules.filter(r => r.id !== ruleId);
    setCustomRules(updated);
    saveCustomRules(updated);
    reapplyRulesToTransactions(updated);

    await deleteCustomRuleFromD1(ruleId);
  };

  // Quick Rule creation from description button
  const handleAddRuleFromDescription = (description: string, category: string, type: TransactionType) => {
    const words = description.split(/\s+/).filter(w => w.length > 2);
    const keyword = words[0] || description;

    const newRule: CategoryRule = {
      id: `rule-quick-${Date.now()}`,
      pattern: keyword.toUpperCase(),
      category,
      type,
      matchType: 'contains',
      priority: 10,
      source: 'custom',
    };

    handleSaveRule(newRule);
  };

  // Extract sorted unique source accounts
  const availableAccounts = useMemo(() => getAvailableAccounts(transactions), [transactions]);

  // Filter active transactions by selected account (all months)
  const filteredByAccountTransactions = useMemo(
    () => filterTransactionsByAccountAndMonth(activeTransactions, selectedAccount, 'all'),
    [activeTransactions, selectedAccount]
  );

  // Filter active transactions by selected account and selected month
  const filteredDashboardTransactions = useMemo(
    () => filterTransactionsByAccountAndMonth(activeTransactions, selectedAccount, selectedMonth),
    [activeTransactions, selectedAccount, selectedMonth]
  );

  // Extract available months in YYYY-MM format sorted descending
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    filteredByAccountTransactions.forEach(t => {
      if (t && t.date && t.date.length >= 7) {
        set.add(t.date.substring(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [filteredByAccountTransactions]);

  // Direct manual transaction addition from table
  const handleAddTransaction = async (newTxData: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = {
      ...newTxData,
      id: `manual-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    };
    const nextTransactions = [newTx, ...transactionsRef.current].sort((a, b) => b.date.localeCompare(a.date));
    transactionsRef.current = nextTransactions;
    setTransactions(nextTransactions);

    const exists = loadedFilesRef.current.find(f => f.accountName === 'Manual Entry');
    const updatedFiles = exists
      ? loadedFilesRef.current.map(f => (f.accountName === 'Manual Entry' ? { ...f, count: f.count + 1 } : f))
      : [...loadedFilesRef.current, { fileName: 'Manual', count: 1, accountName: 'Manual Entry' }];
    loadedFilesRef.current = updatedFiles;
    setLoadedFiles(updatedFiles);

    await syncTransactionsToD1([newTx]);
    await syncLoadedFilesToD1(updatedFiles);
  };

  // Export JSON backup
  const handleExportData = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(transactions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `${APP_CONFIG.exportFilePrefix}-${new Date().toISOString().substring(0, 10)}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white pb-16">
      {/* Dynamic Background Effects */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[140px]" />
        <div className="absolute top-1/3 right-1/4 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[160px]" />
        <div className="absolute bottom-10 left-1/3 w-[450px] h-[450px] bg-blue-600/10 rounded-full blur-[140px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {demoMode && (
          <div className="mb-4 bg-indigo-500/15 border border-indigo-500/30 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-200">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>
                <strong className="text-white">Interactive Demo Mode</strong> — Preloaded with generic sample family
                data. All edits and uploads stay strictly in your browser.
              </span>
            </span>
          </div>
        )}

        <Header
          onOpenRuleModal={() => setIsRuleModalOpen(true)}
          customRulesCount={customRules.length}
          totalTransactions={transactions.length}
          onExportData={handleExportData}
          onLoadSampleData={handleLoadSampleData}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          availableMonths={availableMonths}
          selectedAccount={selectedAccount}
          onSelectAccount={setSelectedAccount}
          availableAccounts={availableAccounts}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
        />

        {activeTab === 'dashboard' ? (
          <>
            <DropZone
              onTransactionsLoaded={handleTransactionsLoaded}
              onLoadSampleData={handleLoadSampleData}
              loadedFiles={loadedFiles}
              onClearAll={handleClearAll}
              onRemoveFile={handleRemoveFile}
              customRules={customRules}
            />

            {uncategorizedTransactions.length > 0 && (
              <div className="mb-6 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 border border-amber-500/30 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white block">
                      {uncategorizedTransactions.length} Uncategorized{' '}
                      {uncategorizedTransactions.length === 1 ? 'Transaction' : 'Transactions'} Detected
                    </span>
                    <span className="text-xs text-slate-300">
                      Review and map items with automatic category rules for future statements.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setIsUncategorizedModalOpen(true)}
                  className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  Review & Categorize Now
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <SummaryCards transactions={filteredDashboardTransactions} />

            <SankeyDiagram
              transactions={filteredDashboardTransactions}
              onCategoryClick={handleCategoryFilterSelect}
              onViewTransactions={scrollToTransactions}
              selectedCategory={selectedCategory}
              selectedMonth={selectedMonth}
              onMonthChange={month => setSelectedMonth(month)}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 my-8">
              <ExpensePieChart
                transactions={filteredDashboardTransactions}
                onSelectCategory={category => handleCategoryFilterSelect(category)}
                selectedCategory={selectedCategory}
              />
              <SpendingTrendChart transactions={filteredByAccountTransactions} />
            </div>

            <RecurringBillsCard
              transactions={filteredByAccountTransactions}
              onSelectCategory={category => handleCategoryFilterSelect(category)}
            />

            <div ref={transactionsSectionRef}>
              <TransactionTable
                transactions={transactions}
                onUpdateCategory={handleUpdateCategory}
                onEditTransaction={handleEditTransaction}
                onDeleteTransaction={handleDeleteTransaction}
                onAddRuleFromDescription={handleAddRuleFromDescription}
                onAddTransaction={handleAddTransaction}
                selectedCategory={selectedCategory}
                selectedMonth={selectedMonth}
                selectedAccount={selectedAccount}
                onClearCategoryFilter={() => setSelectedCategory(null)}
              />
            </div>
          </>
        ) : (
          <PredictiveForecastPage transactions={filteredByAccountTransactions} />
        )}
      </div>

      <RuleManagerModal
        isOpen={isRuleModalOpen}
        onClose={() => setIsRuleModalOpen(false)}
        rules={allRules}
        onSaveRule={handleSaveRule}
        onDeleteRule={handleDeleteRule}
        onReapplyRules={() => reapplyRulesToTransactions(customRules)}
      />

      <UncategorizedAssistantModal
        isOpen={isUncategorizedModalOpen}
        onClose={() => setIsUncategorizedModalOpen(false)}
        uncategorizedTransactions={uncategorizedTransactions}
        onUpdateCategory={handleUpdateCategory}
        onAddRuleFromDescription={handleAddRuleFromDescription}
      />

      <Footer />

      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
