import React, { createContext, useState, useCallback } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

export interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);

const MAX_VISIBLE_TOASTS = 4;
const TOAST_DURATION_MS = 3800;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
      setToasts((prev) => {
        const next = [...prev, { id, type, message }];
        return next.length > MAX_VISIBLE_TOASTS
          ? next.slice(next.length - MAX_VISIBLE_TOASTS)
          : next;
      });

      setTimeout(() => {
        removeToast(id);
      }, TOAST_DURATION_MS);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-9 right-3 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-1.5rem)] sm:w-full pointer-events-none"
      >
        {toasts.map((toast) => {
          const styleMap: Record<
            ToastType,
            { container: string; iconColor: string; barColor: string }
          > = {
            error: {
              container:
                'bg-surface border-slate-200 dark:border-slate-700 border-l-4 border-l-rose-500 text-slate-900 dark:text-slate-100',
              iconColor: 'text-rose-600 dark:text-rose-400',
              barColor: 'bg-rose-500 dark:bg-rose-400',
            },
            success: {
              container:
                'bg-surface border-slate-200 dark:border-slate-700 border-l-4 border-l-emerald-500 text-slate-900 dark:text-slate-100',
              iconColor: 'text-emerald-600 dark:text-emerald-400',
              barColor: 'bg-emerald-500 dark:bg-emerald-400',
            },
            warning: {
              container:
                'bg-surface border-slate-200 dark:border-slate-700 border-l-4 border-l-amber-500 text-slate-900 dark:text-slate-100',
              iconColor: 'text-amber-600 dark:text-amber-400',
              barColor: 'bg-amber-500 dark:bg-amber-400',
            },
            info: {
              container:
                'bg-surface border-slate-200 dark:border-slate-700 border-l-4 border-l-teal-500 text-slate-900 dark:text-slate-100',
              iconColor: 'text-teal-600 dark:text-teal-400',
              barColor: 'bg-teal-500 dark:bg-teal-400',
            },
          };

          const styles = styleMap[toast.type];

          return (
            <div
              key={toast.id}
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto relative overflow-hidden rounded-lg shadow-lg text-xs border transition-all duration-150 ${styles.container}`}
            >
              <div className="flex items-center justify-between gap-3 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {toast.type === 'error' && (
                    <AlertCircle className={`w-5 h-5 shrink-0 ${styles.iconColor}`} aria-hidden="true" />
                  )}
                  {toast.type === 'success' && (
                    <CheckCircle className={`w-5 h-5 shrink-0 ${styles.iconColor}`} aria-hidden="true" />
                  )}
                  {toast.type === 'warning' && (
                    <AlertTriangle className={`w-5 h-5 shrink-0 ${styles.iconColor}`} aria-hidden="true" />
                  )}
                  {toast.type === 'info' && (
                    <Info className={`w-5 h-5 shrink-0 ${styles.iconColor}`} aria-hidden="true" />
                  )}
                  <span className="font-medium leading-snug break-words">{toast.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  className="p-1 hover:opacity-75 rounded transition-opacity shrink-0"
                  aria-label="Bildirimi Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="h-0.5 w-full bg-black/5 dark:bg-white/10">
                <div
                  className={`h-full origin-left ${styles.barColor}`}
                  style={{ animation: `toast-shrink ${TOAST_DURATION_MS}ms linear forwards` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export { useToast } from '../hooks/useToast';
