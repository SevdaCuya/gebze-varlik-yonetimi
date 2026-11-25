import React from 'react';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  color?: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate';
  glow?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  color = 'blue',
}) => {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    amber: 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    rose: 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
    slate: 'bg-slate-100 text-slate-700 border-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  const valStr = String(value ?? '');
  const isVeryLong = valStr.length > 13;
  const isLong = valStr.length > 9;

  return (
    <div className="group bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 px-3.5 py-3 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-default">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
            {title}
          </p>
          <p
            className={`${
              isVeryLong
                ? 'text-base sm:text-lg'
                : isLong
                ? 'text-lg sm:text-xl'
                : 'text-xl sm:text-2xl'
            } font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight tabular-nums truncate`}
            title={valStr}
          >
            {value}
          </p>
          {subtitle && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className={`p-2 rounded-lg border ${colorMap[color]} shrink-0`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
