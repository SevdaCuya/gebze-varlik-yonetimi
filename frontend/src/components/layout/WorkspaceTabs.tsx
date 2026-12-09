import React, { useEffect, useRef, useState } from 'react';
import { X, Layers, ChevronRight, MoreHorizontal } from 'lucide-react';
import type { BreadcrumbItem } from './TopBar';

export interface WorkspaceTab {
  path: string;
  search?: string;
  title: string;
  dirty?: boolean;
}

interface WorkspaceTabsProps {
  tabs: WorkspaceTab[];
  activePath: string;
  breadcrumbs?: BreadcrumbItem[];
  onNavigateBreadcrumb?: (path: string) => void;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
  onCloseOthers: () => void;
  onCloseRight?: (path: string) => void;
  onCloseAll?: () => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  tabs,
  activePath,
  breadcrumbs,
  onNavigateBreadcrumb,
  onSelect,
  onClose,
  onCloseOthers,
  onCloseRight,
  onCloseAll,
  onReorder,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMoreOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [isMoreOpen]);

  if (tabs.length === 0) return null;

  const activeIndex = tabs.findIndex((t) => t.path === activePath);

  return (
    <div className="h-[34px] bg-subtle border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-2.5 sm:px-3.5 shrink-0 select-none z-20">
      <nav
        aria-label="Açık çalışma sekmeleri"
        data-workspace-tabs="true"
        className="flex items-center gap-0.5 overflow-x-auto no-scrollbar h-full pt-1 min-w-0 flex-1"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.path === activePath;
          const isDropTarget = overIdx === index && dragIdx !== null && dragIdx !== index;
          return (
            <div
              key={tab.path}
              draggable={Boolean(onReorder)}
              onDragStart={(e) => {
                setDragIdx(index);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(index));
              }}
              onDragOver={(e) => {
                if (dragIdx === null) return;
                e.preventDefault();
                setOverIdx(index);
              }}
              onDragLeave={() => {
                if (overIdx === index) setOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== index && onReorder) {
                  onReorder(dragIdx, index);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onMouseDown={(e) => {
                if (e.button === 1 && tabs.length > 1) {
                  e.preventDefault();
                  onClose(tab.path);
                }
              }}
              className={`group relative flex items-center gap-1 h-full pl-2.5 pr-1.5 text-[11.5px] rounded-t-md transition-colors duration-100 max-w-[220px] border-t border-x shrink-0 ${
                isActive
                  ? 'bg-canvas text-slate-900 dark:text-slate-100 font-semibold border-slate-200 dark:border-slate-800 z-10'
                  : 'bg-transparent text-slate-700 dark:text-slate-300 border-transparent hover:bg-slate-200/60 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
              } ${isDropTarget ? 'border-l-2 border-l-teal-500' : ''}`}
            >
              {isActive && (
                <span className="absolute top-0 left-0 right-0 h-[2px] bg-teal-600 rounded-t-md" />
              )}
              <button
                type="button"
                data-workspace-tab="true"
                aria-current={isActive ? 'page' : undefined}
                title={tab.title}
                onClick={() => onSelect(tab.path)}
                className="flex items-center gap-1.5 min-w-0 h-full text-left focus:outline-none focus-visible:underline"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    tab.dirty
                      ? 'bg-amber-500'
                      : isActive
                        ? 'bg-teal-500'
                        : 'bg-slate-400 dark:bg-slate-500 group-hover:bg-slate-500'
                  }`}
                  title={tab.dirty ? 'Kaydedilmemiş değişiklik var' : undefined}
                />
                <span className="truncate max-w-[160px]">{tab.title}</span>
              </button>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose(tab.path);
                  }}
                  title="Sekmeyi Kapat"
                  aria-label={`${tab.title} sekmesini kapat`}
                  className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-opacity shrink-0 ${
                    isActive
                      ? 'text-slate-600 hover:text-rose-600 opacity-85 hover:opacity-100'
                      : 'text-slate-500 opacity-0 group-hover:opacity-100 hover:text-rose-600'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-1.5 shrink-0 ml-2">
        {breadcrumbs && breadcrumbs.length > 1 && (
          <nav
            aria-label="Sayfa Yolu"
            className="hidden xl:flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-300 pr-2 border-r border-slate-200 dark:border-slate-700"
          >
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />}
                  {crumb.path && !isLast && onNavigateBreadcrumb ? (
                    <button
                      type="button"
                      onClick={() => onNavigateBreadcrumb(crumb.path!)}
                      className="text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 transition-colors truncate max-w-[110px]"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span
                      className={isLast ? 'font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[140px]' : ''}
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

        {tabs.length > 1 && (
          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setIsMoreOpen((p) => !p)}
              aria-haspopup="menu"
              aria-expanded={isMoreOpen}
              title="Sekme işlemleri ve açık sekmeler"
              aria-label="Sekme işlemleri"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {isMoreOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1 w-56 bg-surface border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-50 text-[11.5px] animate-modal-enter"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsMoreOpen(false);
                    onCloseOthers();
                  }}
                  className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-subtle"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>Diğer Sekmeleri Kapat</span>
                </button>
                {onCloseRight && activeIndex >= 0 && activeIndex < tabs.length - 1 && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMoreOpen(false);
                      onCloseRight(activePath);
                    }}
                    className="w-full px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-subtle"
                  >
                    Sağdakileri Kapat
                  </button>
                )}
                {onCloseAll && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMoreOpen(false);
                      onCloseAll();
                    }}
                    className="w-full px-3 py-1.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    Tümünü Kapat
                  </button>
                )}
                <div role="separator" className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <div className="max-h-48 overflow-y-auto py-0.5">
                  {tabs.map((tab) => (
                    <button
                      key={`jump-${tab.path}`}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreOpen(false);
                        onSelect(tab.path);
                      }}
                      className={`w-full px-3 py-1 text-left flex items-center justify-between gap-2 truncate hover:bg-subtle ${
                        tab.path === activePath
                          ? 'font-semibold text-teal-700 dark:text-teal-300'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate">{tab.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
