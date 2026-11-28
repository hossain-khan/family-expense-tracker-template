import React from 'react';
import { Sparkles, Tag, Download, Eye, EyeOff, Calendar, LayoutDashboard, TrendingUp, Users } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { formatMonthLabel } from '../utils/formatters';

interface HeaderProps {
  onLoadSampleData?: () => void;
  onOpenRuleManager?: () => void;
  onOpenRuleModal?: () => void;
  onExportData?: () => void;
  onExportReport?: () => void;
  showTransfers?: boolean;
  onToggleTransfers?: () => void;
  transactionCount?: number;
  totalTransactions?: number;
  customRulesCount?: number;
  selectedMonth?: string;
  onSelectMonth?: (month: string) => void;
  availableMonths?: string[];
  selectedAccount?: string;
  onSelectAccount?: (account: string) => void;
  availableAccounts?: string[];
  activeTab?: 'dashboard' | 'forecast';
  onSelectTab?: (tab: 'dashboard' | 'forecast') => void;
}

export const Header: React.FC<HeaderProps> = ({
  onLoadSampleData,
  onOpenRuleManager,
  onOpenRuleModal,
  onExportData,
  onExportReport,
  showTransfers = false,
  onToggleTransfers,
  transactionCount = 0,
  totalTransactions = 0,
  selectedMonth = 'all',
  onSelectMonth,
  availableMonths = [],
  selectedAccount = 'all',
  onSelectAccount,
  availableAccounts = [],
  activeTab = 'dashboard',
  onSelectTab,
}) => {
  const count = totalTransactions || transactionCount;
  const handleRulesClick = onOpenRuleManager || onOpenRuleModal;
  const handleExportClick = onExportReport || onExportData;
  const showAccountFilter = Boolean(onSelectAccount && availableAccounts.length > 1);
  const hasScopeControls = showAccountFilter || Boolean(onSelectMonth) || Boolean(onToggleTransfers);

  return (
    <header className="glass-panel sticky top-4 z-40 rounded-3xl border border-slate-800/80 px-6 py-4 mb-6 shadow-2xl backdrop-blur-xl">
      <div className="max-w-7xl mx-auto flex flex-col gap-3">
        {/* Row 1: Brand, Navigation Tabs & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold tracking-tight text-white font-sans">{APP_CONFIG.appName}</h1>
                  {APP_CONFIG.appBadge && (
                    <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full font-mono uppercase">
                      {APP_CONFIG.appBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">{APP_CONFIG.appTagline}</p>
              </div>
            </div>

            {onSelectTab && (
              <div className="bg-slate-900/90 border border-slate-800 p-1 rounded-2xl flex items-center gap-1">
                <button
                  onClick={() => onSelectTab('dashboard')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  Dashboard &amp; Flow
                </button>

                <button
                  onClick={() => onSelectTab('forecast')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'forecast'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5 text-indigo-300" />
                  Predictive Forecast
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {handleRulesClick && (
              <button
                onClick={handleRulesClick}
                className="bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-indigo-400" />
                Auto Rules
              </button>
            )}

            {count === 0 && onLoadSampleData && (
              <button
                onClick={onLoadSampleData}
                className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                Sample Data
              </button>
            )}

            {count > 0 && handleExportClick && (
              <button
                onClick={handleExportClick}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-950/40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Global Scope Strip */}
        {hasScopeControls && (
          <div className="border-t border-slate-800/60 pt-3 flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">Scope:</span>

            {showAccountFilter && onSelectAccount && (
              <div className="flex items-center gap-2 bg-slate-900/90 border border-indigo-500/30 px-3 py-1.5 rounded-xl shadow-md">
                <Users className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                <select
                  aria-label="Account Filter"
                  value={selectedAccount}
                  onChange={e => onSelectAccount(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-slate-900 text-white">
                    All Accounts / Household
                  </option>
                  {availableAccounts.map(acc => (
                    <option key={acc} value={acc} className="bg-slate-900 text-white">
                      {acc}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onSelectMonth && (
              <div className="flex items-center gap-2 bg-slate-900/90 border border-indigo-500/30 px-3 py-1.5 rounded-xl shadow-md">
                <Calendar className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                <select
                  aria-label="Month Filter"
                  value={selectedMonth}
                  onChange={e => onSelectMonth(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-slate-900 text-white">
                    All Months (Total Period)
                  </option>
                  {(availableMonths || []).map(m => (
                    <option key={m} value={m} className="bg-slate-900 text-white">
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onToggleTransfers && (
              <button
                onClick={onToggleTransfers}
                title={
                  showTransfers
                    ? 'Internal transfers included in charts'
                    : 'Internal transfers hidden from charts to prevent double counting'
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all border cursor-pointer ${
                  showTransfers
                    ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700/60 hover:bg-slate-800'
                }`}
              >
                {showTransfers ? (
                  <Eye className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                )}
                {showTransfers ? 'Transfers: On' : 'Transfers: Off'}
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
