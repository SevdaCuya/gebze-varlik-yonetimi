import React, { useEffect, useId, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { formatNumber } from './formatters';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: string;
  sparkline?: number[];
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
    const durationMs = 180;
    const startVal = Math.max(0, Math.floor(target * 0.72));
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

const SPARKLINE_STROKE: Record<NonNullable<StatCardProps['color']>, string> = {
  blue: '#0284c7',
  emerald: '#059669',
  teal: '#0d9488',
  amber: '#d97706',
  rose: '#e11d48',
  indigo: '#4f46e5',
  slate: '#64748b',
};

const MiniSparkline: React.FC<{ data: number[]; color: NonNullable<StatCardProps['color']> }> = ({
  data,
  color,
}) => {
  const gradId = useId();
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const width = 64;
  const height = 20;
  const padY = 2;

  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePoints = points.join(' ');
  const areaPoints = `0,${height} ${linePoints} ${width},${height}`;
  const stroke = SPARKLINE_STROKE[color];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-16 h-5 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePoints}
      />
    </svg>
  );
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  sparkline,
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
    slate: 'bg-subtle text-slate-700 border-slate-200/80 dark:text-slate-300 dark:border-slate-700',
  };

  const valStr = String(animatedValue ?? '');
  const isVeryLong = valStr.length > 13;
  const isLong = valStr.length > 9;

  const baseClass =
    'group w-full text-left bg-surface rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3.5 transition-colors duration-150';
  const interactiveClass = onClick
    ? 'cursor-pointer hover:border-teal-500/60 dark:hover:border-teal-500/60 hover:bg-slate-50/40 dark:hover:bg-slate-800/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500'
    : 'cursor-default hover:border-slate-300 dark:hover:border-slate-700';

  const content = (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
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
            } font-semibold text-slate-900 dark:text-slate-50 mt-1 tracking-[-0.02em] tabular-nums truncate`}
            title={valStr}
          >
            {animatedValue}
          </p>
        </div>
        {icon && (
          <div className={`p-2 rounded-lg border ${colorMap[color]} shrink-0`}>
            {icon}
          </div>
        )}
      </div>

      {(subtitle || trend || (sparkline && sparkline.length >= 2)) && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="min-w-0 flex items-center gap-1.5">
            {trend && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-subtle text-[10px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                {trend}
              </span>
            )}
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
            )}
          </div>
          {sparkline && sparkline.length >= 2 && <MiniSparkline data={sparkline} color={color} />}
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
  <div className="bg-surface rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3.5 animate-pulse">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-6 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-2.5 w-32 bg-slate-100 dark:bg-slate-800 rounded" />
      </div>
      <div className="w-9 h-9 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0" />
    </div>
  </div>
);

export default StatCard;
