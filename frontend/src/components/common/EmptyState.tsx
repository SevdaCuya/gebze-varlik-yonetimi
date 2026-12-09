import React from 'react';
import { Button } from './Button';
import { StateIllustration } from './StateIllustration';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Liste, arama sonucu ve sekme içerikleri için standart boş durum bileşeni.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-surface px-6 py-10 text-center flex flex-col items-center justify-center gap-3 ${className}`.trim()}
    >
      <div className="w-12 h-12 rounded-xl bg-subtle border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400">
        {icon || <StateIllustration variant="empty" className="w-6 h-6" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        {description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
        )}
      </div>
      {actionLabel && onAction && (
        <Button type="button" variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
