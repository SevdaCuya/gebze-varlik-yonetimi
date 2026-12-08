import React from 'react';
import { ArrowRight } from 'lucide-react';
import { getAuditFieldLabel, parseAuditDiff } from './auditDiffUtils';

interface AuditDiffViewerProps {
  oldValueJson?: string | null;
  newValueJson?: string | null;
  compact?: boolean;
}

/**
 * Denetim kayıtlarındaki eski/yeni JSON veya metin değerlerini alan bazlı görsel diff olarak sunar.
 */
export const AuditDiffViewer: React.FC<AuditDiffViewerProps> = ({
  oldValueJson,
  newValueJson,
  compact = true,
}) => {
  if (!oldValueJson && !newValueJson) return null;

  const parsed = parseAuditDiff(oldValueJson, newValueJson);

  if (!parsed.isStructured) {
    return (
      <div className="mt-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-[11px] font-mono space-y-1">
        {parsed.rawOld && (
          <div className="px-2 py-1 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 overflow-x-auto whitespace-pre-wrap break-all">
            <span className="font-bold text-rose-800 dark:text-rose-200 mr-1">- Eski:</span>
            {parsed.rawOld}
          </div>
        )}
        {parsed.rawNew && (
          <div className="px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
            <span className="font-bold text-emerald-800 dark:text-emerald-200 mr-1">+ Yeni:</span>
            {parsed.rawNew}
          </div>
        )}
      </div>
    );
  }

  const changedRows = parsed.rows.filter((r) => r.changed);
  const displayRows = changedRows.length > 0 ? changedRows : parsed.rows;

  return (
    <div
      className={`mt-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 overflow-hidden ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
        {displayRows.map((row) => (
          <div
            key={row.field}
            className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 px-2.5 py-1.5 items-center"
          >
            <div className="sm:col-span-4 font-semibold text-slate-700 dark:text-slate-300 truncate" title={row.field}>
              {getAuditFieldLabel(row.field)}
            </div>
            <div className="sm:col-span-8 flex flex-wrap items-center gap-1.5 font-mono">
              {oldValueJson && (
                <span className="inline-block px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900 line-through break-all">
                  {row.oldValue}
                </span>
              )}
              {oldValueJson && newValueJson && (
                <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
              )}
              {newValueJson && (
                <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900 font-medium break-all">
                  {row.newValue}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
