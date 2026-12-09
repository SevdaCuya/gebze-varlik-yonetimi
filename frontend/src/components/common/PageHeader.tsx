import React from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Tüm kurumsal modül ekranlarında tek tip sayfa üst başlık şeridi.
 * Başlık (h1), açıklama satırı ve sağda hizalı birincil/ikincil eylem butonlarını barındırır.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  icon,
  badge,
  actions,
  className = '',
}) => {
  return (
    <div
      className={`desktop-chrome flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-surface px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 ${className}`.trim()}
    >
      <div className="min-w-0 flex items-center gap-2.5">
        {icon && (
          <div className="w-7 h-7 rounded-md bg-subtle border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.02em] text-slate-900 dark:text-slate-50 truncate leading-tight">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-[11.5px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug truncate">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">{actions}</div>
      )}
    </div>
  );
};

export default PageHeader;
