import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { formatNumber } from './formatters';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  color?: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal' | 'slate';
  onClick?: () => void;
  ariaLabel?: string;
}

function useAnimatedNumber(target: string | number): string | number {
  const isNumeric = typeof target === 'number' && Number.isFinite(target);
  const [displayNum, setDisplayNum] = useState<number>(isNumeric ? target : 0);

  useEffect(() => {
    if (!isNumeric) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || target === 0) {
      setDisplayNum(target);
      return;
    }

    let rafId = 0;
    const durationMs = 260;
    const startVal = Math.max(0, Math.floor(target * 0.65));
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      setDisplayNum(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isNumeric, target]);

  if (!isNumeric) return target;
  return formatNumber(displayNum);
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  color = 'blue',
  onClick,
  ariaLabel,
}) => {
  const animatedValue = useAnimatedNumber(value);

  const colorMap = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
    teal: 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60',
    amber: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
    rose: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60',
    slate: 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };

  const valStr = String(animatedValue ?? '');
  const isVeryLong = valStr.length > 13;
  const isLong = valStr.length > 9;

  const baseClass =
    'group w-full text-left bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 px-3.5 py-3 shadow-2xs transition-all';
  const interactiveClass = onClick
    ? 'cursor-pointer hover:border-teal-400/80 dark:hover:border-teal-600/80 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500'
    : 'cursor-default hover:border-slate-300 dark:hover:border-slate-700';

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
            {title}
          </p>
          {onClick && (
            <ArrowUpRight
              className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:text-teal-600 transition-opacity shrink-0"
              aria-hidden="true"
            />
          )}
        </div>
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
          {animatedValue}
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
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel || `${title}: ${valStr}`}
        className={`${baseClass} ${interactiveClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`${baseClass} ${interactiveClass}`}>{content}</div>;
};

export const StatCardSkeleton: React.FC = () => (
  <div className="bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 px-3.5 py-3 shadow-2xs animate-pulse">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-2.5 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
      </div>
      <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0" />
    </div>
  </div>
);

export default StatCard;
