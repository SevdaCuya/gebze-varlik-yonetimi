import React, { useEffect, useRef, useState } from 'react';

export interface ContextMenuItem {
  id: string;
  label?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  danger?: boolean;
  type?: 'item' | 'separator';
  onSelect?: () => void;
}

interface ContextMenuProps {
  isOpen: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
  ariaLabel?: string;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  isOpen,
  x,
  y,
  items,
  onClose,
  ariaLabel = 'Bağlam menüsü',
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const valid = items.findIndex((it) => it.type !== 'separator' && !it.disabled);
    setActiveIdx(valid >= 0 ? valid : 0);
    const t = window.setTimeout(() => {
      itemRefs.current[valid >= 0 ? valid : 0]?.focus();
    }, 10);

    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onScroll = () => onClose();

    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [isOpen, items, onClose]);

  if (!isOpen || items.length === 0) return null;

  const estWidth = 236;
  const estHeight = Math.min(360, items.length * 32 + 12);
  const clampedX =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(x, window.innerWidth - estWidth - 8))
      : x;
  const clampedY =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(y, window.innerHeight - estHeight - 8))
      : y;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }

    const validIndices = items
      .map((it, i) => (it.type !== 'separator' && !it.disabled ? i : -1))
      .filter((i) => i >= 0);
    if (validIndices.length === 0) return;

    const pos = validIndices.indexOf(activeIdx);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = validIndices[(pos + 1) % validIndices.length];
      setActiveIdx(next);
      itemRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = validIndices[(pos - 1 + validIndices.length) % validIndices.length];
      setActiveIdx(prev);
      itemRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIdx(validIndices[0]);
      itemRefs.current[validIndices[0]]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = validIndices[validIndices.length - 1];
      setActiveIdx(last);
      itemRefs.current[last]?.focus();
    }
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: clampedX, top: clampedY, minWidth: `${estWidth}px` }}
      className="fixed z-[9998] bg-surface border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 select-none animate-modal-enter"
    >
      {items.map((item, idx) => {
        if (item.type === 'separator') {
          return (
            <div
              key={item.id}
              role="separator"
              className="my-1 border-t border-slate-200 dark:border-slate-800"
            />
          );
        }
        return (
          <button
            key={item.id}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            aria-disabled={item.disabled || undefined}
            title={item.disabled && item.disabledReason ? item.disabledReason : item.label}
            tabIndex={-1}
            onClick={() => {
              if (item.disabled) return;
              onClose();
              item.onSelect?.();
            }}
            className={`w-full px-3 py-1.5 text-left text-[12px] flex items-center justify-between gap-4 transition-colors duration-75 ${
              item.disabled
                ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                : item.danger
                  ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 focus:bg-rose-50 dark:focus:bg-rose-950/40 focus:outline-none'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:text-teal-800 dark:hover:text-teal-200 focus:bg-teal-50 dark:focus:bg-teal-950/50 focus:outline-none'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              {item.icon && <span className="shrink-0 opacity-85">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </span>
            {item.shortcut && (
              <span className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                {item.shortcut}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
