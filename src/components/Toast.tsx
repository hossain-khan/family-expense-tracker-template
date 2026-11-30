import React, { useEffect } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning';
  title: string;
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts = [], onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm sm:max-w-md w-full px-4 pointer-events-none">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const getThemeStyles = () => {
    switch (toast.type) {
      case 'success':
        return {
          bg: 'bg-slate-900/95 border-emerald-500/40 text-white',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        };
      case 'warning':
        return {
          bg: 'bg-slate-900/95 border-amber-500/40 text-white',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        };
      case 'info':
      default:
        return {
          bg: 'bg-slate-900/95 border-indigo-500/40 text-white',
          icon: <Info className="w-5 h-5 text-indigo-400 shrink-0" />,
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        };
    }
  };

  const theme = getThemeStyles();

  return (
    <div
      className={`glass-panel p-4 rounded-2xl border ${theme.bg} shadow-2xl backdrop-blur-xl flex items-start gap-3 pointer-events-auto transition-all animate-in slide-in-from-bottom-5 fade-in duration-300`}
    >
      <div className="pt-0.5">{theme.icon}</div>
      <div className="flex-1 pr-2">
        <h4 className="text-xs font-bold text-white flex items-center gap-2">
          {toast.title}
          <span className={`text-[10px] font-mono px-2 py-0.2 rounded-full border ${theme.badge}`}>System</span>
        </h4>
        <p className="text-xs text-slate-300 mt-0.5 leading-snug">{toast.message}</p>
        {toast.action && (
          <button
            onClick={() => {
              toast.action?.onClick();
              onDismiss(toast.id);
            }}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
