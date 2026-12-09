import React from 'react';
import { X, Layers, ChevronRight } from 'lucide-react';
import type { BreadcrumbItem } from './TopBar';

export interface WorkspaceTab {
  path: string;
  title: string;
}

interface WorkspaceTabsProps {
  tabs: WorkspaceTab[];
  activePath: string;
  breadcrumbs?: BreadcrumbItem[];
  onNavigateBreadcrumb?: (path: string) => void;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
  onCloseOthers: () => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  tabs,
  activePath,
  breadcrumbs,
  onNavigateBreadcrumb,
  onSelect,
  onClose,
  onCloseOthers,
}) => {
  if (tabs.length === 0) return null;

  return (
    <div className="h-[34px] bg-subtle border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-3 sm:px-4 shrink-0 select-none overflow-hidden z-20">
      <div
        role="tablist"
        aria-label="Açık çalışma sekmeleri"
        className="flex items-center gap-1 overflow-x-auto no-scrollbar h-full pt-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.path === activePath;
          return (
            <div
              key={tab.path}
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelect(tab.path)}
              onMouseDown={(e) => {
                if (e.button === 1 && tabs.length > 1) {
                  e.preventDefault();
                  onClose(tab.path);
                }
              }}
              className={`group relative flex items-center gap-2 h-full px-3 text-[11.5px] rounded-t-lg cursor-pointer transition-colors max-w-[200px] border-t border-x ${
                isActive
                  ? 'bg-canvas text-slate-900 dark:text-slate-100 font-semibold border-slate-200 dark:border-slate-800 z-10'
                  : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-teal-600 rounded-t-md" />
              )}
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isActive ? 'bg-teal-500' : 'bg-slate-300 dark:bg-slate-600 group-hover:bg-slate-400'
                }`}
              />
              <span className="truncate">{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(tab.path);
                  }}
                  title="Sekmeyi Kapat"
                  className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-opacity ${
                    isActive
                      ? 'text-slate-500 hover:text-rose-600 opacity-80 hover:opacity-100'
                      : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-rose-600'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-2">
        {breadcrumbs && breadcrumbs.length > 1 && (
          <nav
            aria-label="Sayfa Yolu"
            className="hidden xl:flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 pr-2 border-r border-slate-200 dark:border-slate-700"
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />}
                  {crumb.path && !isLast && onNavigateBreadcrumb ? (
                    <button
                      type="button"
                      onClick={() => onNavigateBreadcrumb(crumb.path!)}
                      className="hover:text-teal-700 dark:hover:text-teal-300 transition-colors truncate max-w-[110px]"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span
                      className={isLast ? 'font-medium text-slate-700 dark:text-slate-200 truncate max-w-[140px]' : ''}
                      aria-current={isLast ? 'page' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}

        {tabs.length > 2 && (
          <button
            type="button"
            onClick={onCloseOthers}
            title="Aktif sekme dışındaki tüm sekmeleri kapat"
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded shrink-0 transition-colors"
          >
            <Layers className="w-3 h-3" />
            Diğerlerini Kapat
          </button>
        )}
      </div>
    </div>
  );
};
