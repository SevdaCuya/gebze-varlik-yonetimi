import React from 'react';
import { X, Layers } from 'lucide-react';

export interface WorkspaceTab {
  path: string;
  title: string;
}

interface WorkspaceTabsProps {
  tabs: WorkspaceTab[];
  activePath: string;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
  onCloseOthers: () => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  tabs,
  activePath,
  onSelect,
  onClose,
  onCloseOthers,
}) => {
  if (tabs.length === 0) return null;

  return (
    <div className="h-[34px] bg-slate-100/95 dark:bg-[#0d1526] border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between px-2 shrink-0 select-none overflow-hidden">
      <div
        role="tablist"
        aria-label="Açık çalışma sekmeleri"
        className="flex items-center gap-0.5 overflow-x-auto no-scrollbar h-full pt-1"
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
              className={`group relative flex items-center gap-2 h-full px-3 text-[11.5px] rounded-t-md cursor-pointer transition-colors max-w-[200px] border-t border-x ${
                isActive
                  ? 'bg-[#f8fafc] dark:bg-[#0b1120] text-slate-900 dark:text-white font-semibold border-slate-200 dark:border-slate-700/90 z-10'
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

      {tabs.length > 2 && (
        <button
          type="button"
          onClick={onCloseOthers}
          title="Aktif sekme dışındaki tüm sekmeleri kapat"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded shrink-0 ml-2 transition-colors"
        >
          <Layers className="w-3 h-3" />
          Diğerlerini Kapat
        </button>
      )}
    </div>
  );
};
