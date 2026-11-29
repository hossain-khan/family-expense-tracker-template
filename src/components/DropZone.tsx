import React, { useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Layers,
  X,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getAcceptedFileExtensions, getSupportedFormatsSummary, processStatementFile } from '../processors/registry';
import { Transaction, CategoryRule } from '../types/finance';

interface DropZoneProps {
  onTransactionsLoaded: (
    newTransactions: Transaction[],
    fileName: string,
    accountName?: string,
    enrichedCount?: number
  ) => void;
  onLoadSampleData: () => void;
  loadedFiles: { fileName: string; count: number; accountName: string }[];
  onClearAll: () => void;
  onRemoveFile?: (fileName: string) => void;
  customRules: CategoryRule[];
}

interface PendingPasswordFile {
  file: File;
  error?: string;
}

export const DropZone: React.FC<DropZoneProps> = ({
  onTransactionsLoaded,
  onLoadSampleData,
  loadedFiles = [],
  onClearAll,
  onRemoveFile,
  customRules,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [passwordQueue, setPasswordQueue] = useState<PendingPasswordFile[]>([]);
  const [pdfPassword, setPdfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const acceptedExtensions = useMemo(() => getAcceptedFileExtensions(), []);
  const formatsSummary = useMemo(() => getSupportedFormatsSummary(), []);

  const processFiles = useCallback(
    async (files: FileList | File[]) => {
      setLoading(true);
      setErrorMsg(null);

      const fileArray = Array.from(files);
      const errors: string[] = [];
      const needsPasswordFiles: PendingPasswordFile[] = [];

      await Promise.all(
        fileArray.map(async file => {
          const result = await processStatementFile(file, customRules);
          if (result.needsPassword) {
            needsPasswordFiles.push({ file, error: result.passwordError });
          } else if (result.errors.length > 0) {
            errors.push(...result.errors);
          } else if (result.transactions.length > 0) {
            onTransactionsLoaded(result.transactions, file.name, result.accountName, result.enrichedCount);
          } else {
            errors.push(`Could not find valid transactions in ${file.name}`);
          }
        })
      );

      if (needsPasswordFiles.length > 0) {
        setPasswordQueue(prev => [...prev, ...needsPasswordFiles]);
      }
      if (errors.length > 0) {
        setErrorMsg(errors.join(' '));
      }
      setLoading(false);
    },
    [customRules, onTransactionsLoaded]
  );

  const currentProtectedFile = passwordQueue[0] ?? null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProtectedFile || !pdfPassword) return;

    setUnlocking(true);
    const result = await processStatementFile(currentProtectedFile.file, customRules, undefined, pdfPassword);
    setUnlocking(false);

    if (result.needsPassword) {
      setPasswordQueue(prev =>
        prev.map((item, idx) =>
          idx === 0 ? { ...item, error: result.passwordError || 'Incorrect PDF password. Please try again.' } : item
        )
      );
      return;
    }

    if (result.errors.length > 0) {
      setErrorMsg(prev => (prev ? `${prev} ${result.errors.join(' ')}` : result.errors.join(' ')));
    } else if (result.transactions.length > 0) {
      onTransactionsLoaded(
        result.transactions,
        currentProtectedFile.file.name,
        result.accountName,
        result.enrichedCount
      );
    } else {
      setErrorMsg(prev => {
        const msg = `Could not find valid transactions in ${currentProtectedFile.file.name}`;
        return prev ? `${prev} ${msg}` : msg;
      });
    }

    setPdfPassword('');
    setShowPassword(false);
    setPasswordQueue(prev => prev.slice(1));
  };

  const handleSkipProtectedFile = () => {
    setPdfPassword('');
    setShowPassword(false);
    setPasswordQueue(prev => prev.slice(1));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-6 shadow-2xl border border-slate-800/80 mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-indigo-400" />
            Import Bank Statements
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Drag &amp; drop financial statements ({formatsSummary.extensions.join(', ')}). Automatic categorization is
            applied instantly.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {loadedFiles.length === 0 && (
            <button
              onClick={onLoadSampleData}
              className="glass-card hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/30 hover:border-indigo-500/60 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-indigo-950/40"
            >
              <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
              Load Sample Data
            </button>
          )}

          {loadedFiles.length > 0 && (
            <button
              onClick={onClearAll}
              className="text-xs text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-slate-800 hover:border-rose-500/30"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset All
            </button>
          )}
        </div>
      </div>

      {/* Drag Zone Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300 flex flex-col items-center justify-center cursor-pointer ${
          isDragOver
            ? 'border-indigo-500 bg-indigo-500/10 scale-[1.01]'
            : 'border-slate-700/70 hover:border-slate-500 bg-slate-900/40'
        }`}
      >
        <input
          type="file"
          accept={acceptedExtensions}
          multiple
          onChange={handleFileInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />

        <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-3 group-hover:scale-110 transition-transform">
          <UploadCloud className="w-7 h-7" />
        </div>

        <p className="text-sm font-semibold text-slate-200">
          Drop your statement files here, or{' '}
          <span className="text-indigo-400 underline decoration-indigo-500/50">browse files</span>
        </p>
        <p className="text-xs text-slate-400 mt-1 max-w-lg">
          Active processors:{' '}
          <span className="text-slate-300 font-medium">{formatsSummary.processorNames.join(', ')}</span>. Add custom
          CSV, PDF, or OCR processors in <code className="text-slate-300">src/processors/registry.ts</code>.
        </p>

        {loading && (
          <div className="mt-3 text-xs text-indigo-400 flex items-center gap-2 font-medium">
            <RefreshCw className="w-4 h-4 animate-spin" /> Processing statements &amp; categorizing transactions...
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 text-xs text-rose-400 flex items-center gap-1.5 bg-rose-500/10 px-3 py-1.5 rounded-lg border border-rose-500/30">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {errorMsg}
          </div>
        )}
      </div>

      {/* Loaded Files Badges */}
      {loadedFiles.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-800/60">
          <div className="text-xs text-slate-400 font-semibold mb-2 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            Active Statement Sources:
          </div>
          <div className="flex flex-wrap gap-2">
            {loadedFiles.map((file, idx) => (
              <div
                key={`${file.fileName}-${idx}`}
                className="glass-card bg-slate-800/60 border border-indigo-500/20 px-3 py-1.5 rounded-xl text-xs flex items-center gap-2 text-slate-200"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-semibold text-white">{file.accountName}</span>
                <span className="text-slate-400 font-mono">({file.fileName})</span>
                <span className="bg-indigo-500/20 text-indigo-300 font-mono text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {file.count} txs
                </span>
                {onRemoveFile && (
                  <button
                    type="button"
                    onClick={() => onRemoveFile(file.fileName)}
                    className="ml-0.5 p-0.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                    title={`Remove ${file.fileName}`}
                    aria-label={`Remove ${file.fileName}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unlock Protected PDF Modal */}
      {currentProtectedFile &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-[#090d16]/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl border border-indigo-500/30">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Unlock Protected PDF</h3>
                    <p className="text-[11px] text-slate-400 font-mono truncate max-w-[260px]">
                      {currentProtectedFile.file.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSkipProtectedFile}
                  aria-label="Skip protected PDF"
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div>
                  <label htmlFor="pdf-password-input" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    PDF Password
                  </label>
                  <div className="relative">
                    <input
                      id="pdf-password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={pdfPassword}
                      onChange={e => setPdfPassword(e.target.value)}
                      placeholder="Enter statement password"
                      autoFocus
                      required
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-3 pr-10 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {currentProtectedFile.error && (
                  <div className="text-xs text-rose-400 flex items-center gap-1.5 bg-rose-500/10 px-3 py-2 rounded-xl border border-rose-500/30">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{currentProtectedFile.error}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleSkipProtectedFile}
                    className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                  >
                    Skip
                  </button>
                  <button
                    type="submit"
                    disabled={unlocking || !pdfPassword}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-lg transition-all cursor-pointer"
                  >
                    {unlocking ? 'Unlocking...' : 'Retry'}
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
