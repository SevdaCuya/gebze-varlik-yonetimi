import React from 'react';

export interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = 'h-4 w-full' }) => (
  <div
    aria-hidden="true"
    className={`rounded-lg bg-slate-200/80 dark:bg-slate-800/80 animate-pulse ${className}`.trim()}
  />
);

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div
    aria-hidden="true"
    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
  >
    <Skeleton className="h-4 w-1/3" />
    {Array.from({ length: lines }).map((_, idx) => (
      <Skeleton key={idx} className={`h-3 ${idx === lines - 1 ? 'w-2/3' : 'w-full'}`} />
    ))}
  </div>
);

export const SkeletonTableRows: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => (
  <div aria-hidden="true" className="space-y-2.5 p-4">
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <div key={rowIdx} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((__, colIdx) => (
          <Skeleton key={colIdx} className="h-4 w-full" />
        ))}
      </div>
    ))}
  </div>
);
