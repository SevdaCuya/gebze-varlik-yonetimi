import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { StateIllustration } from './StateIllustration';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/**
 * Veri çekme veya modül hataları için ortak hata durumu ve yeniden deneme kartı.
 */
export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Veriler Yüklenemedi',
  message = 'Sunucu ile iletişim kurulurken beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.',
  onRetry,
  retryLabel = 'Tekrar Dene',
  className = '',
}) => {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 px-6 py-8 text-center flex flex-col items-center justify-center gap-3 ${className}`.trim()}
    >
      <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-900/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400">
        <StateIllustration variant="error" className="w-6 h-6" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-rose-900 dark:text-rose-100">{title}</h3>
        <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
};
