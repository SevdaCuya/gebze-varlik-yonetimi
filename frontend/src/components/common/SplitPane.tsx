import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelRightClose, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export interface SplitPaneProps {
  paneId: string;
  left: React.ReactNode;
  right: React.ReactNode;
  isRightOpen: boolean;
  onCloseRight?: () => void;
  rightTitle?: string;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}

/**
 * Bağımlılıksız yeniden boyutlandırılabilir masaüstü Ana / Detay (Master-Detail) bölücü.
 * - Fare sürükleme + role="separator" klavye ok tuşları desteği (ArrowLeft / ArrowRight / Home / End)
 * - Çift tıklama ile varsayılan genişliğe sıfırlama
 * - Kullanıcıya özel localStorage kalıcılığı ve dar ekran (<=1400px) yatay taşma koruması
 */
export const SplitPane: React.FC<SplitPaneProps> = ({
  paneId,
  left,
  right,
  isRightOpen,
  onCloseRight,
  rightTitle = 'Hızlı Önizleme',
  defaultWidth = 380,
  minWidth = 290,
  maxWidth = 560,
}) => {
  const { user } = useAuth();
  const userKey = user?.username || 'anon';
  const storageKey = `gebze_ekys_split_${userKey}_${paneId}`;

  const [width, setWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return defaultWidth;
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= minWidth && parsed <= maxWidth) {
      return parsed;
    }
    return defaultWidth;
  });
  const [isDragging, setIsDragging] = useState(false);

  const widthRef = useRef(width);
  widthRef.current = width;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? Number(raw) : NaN;
    if (Number.isFinite(parsed) && parsed >= minWidth && parsed <= maxWidth) {
      setWidth(parsed);
    } else {
      setWidth(defaultWidth);
    }
  }, [storageKey, defaultWidth, minWidth, maxWidth]);

  const persistWidth = useCallback(
    (next: number) => {
      const clamped = Math.max(minWidth, Math.min(maxWidth, Math.round(next)));
      setWidth(clamped);
      if (typeof window !== 'undefined') {
        localStorage.setItem(storageKey, String(clamped));
      }
    },
    [maxWidth, minWidth, storageKey]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = widthRef.current;
    setIsDragging(true);
    document.body.style.cursor = 'col-resize';

    const onMove = (ev: PointerEvent) => {
      const delta = startX - ev.clientX;
      const next = Math.max(minWidth, Math.min(maxWidth, startWidth + delta));
      setWidth(Math.round(next));
    };

    const onUp = (ev: PointerEvent) => {
      setIsDragging(false);
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const delta = startX - ev.clientX;
      persistWidth(startWidth + delta);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      persistWidth(widthRef.current + step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      persistWidth(widthRef.current - step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      persistWidth(maxWidth);
    } else if (e.key === 'End') {
      e.preventDefault();
      persistWidth(minWidth);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      persistWidth(defaultWidth);
    }
  };

  // Dar masaüstü ekranlarında (<1440px) taşmayı engellemek için panel genişliğini güvenli sınırla
  const effectiveWidth =
    typeof window !== 'undefined' && window.innerWidth < 1440
      ? Math.min(width, Math.max(minWidth, Math.floor(window.innerWidth * 0.30)))
      : width;

  return (
    <div className="flex flex-col lg:flex-row min-w-0 w-full gap-2.5 items-stretch">
      {/* Ana Liste Bölmesi */}
      <div className="flex-1 min-w-0 flex flex-col">{left}</div>

      {/* Masaüstü Bölücü + Sağ Önizleme Paneli */}
      {isRightOpen && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Önizleme paneli genişliğini ayarla"
            aria-valuenow={effectiveWidth}
            aria-valuemin={minWidth}
            aria-valuemax={maxWidth}
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onKeyDown={handleKeyDown}
            onDoubleClick={() => persistWidth(defaultWidth)}
            title="Panel genişliğini sürükleyin veya çift tıklayarak sıfırlayın (Ok tuşları desteklenir)"
            className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center rounded-full group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
              isDragging ? 'bg-teal-500/40' : 'hover:bg-teal-500/25'
            }`}
          >
            <span
              className={`w-0.5 h-10 rounded-full transition-colors ${
                isDragging
                  ? 'bg-teal-600'
                  : 'bg-slate-300 dark:bg-slate-700 group-hover:bg-teal-500'
              }`}
            />
          </div>

          <aside
            aria-label={rightTitle}
            style={{ ['--split-width' as string]: `${effectiveWidth}px` }}
            className={`w-full lg:w-[var(--split-width)] shrink-0 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden ${
              isDragging ? '' : 'transition-[width] duration-150 ease-out'
            }`}
          >
            <div className="desktop-chrome px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-elevated flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                {rightTitle}
              </span>
              {onCloseRight && (
                <button
                  type="button"
                  onClick={onCloseRight}
                  title="Önizleme Panelini Kapat (Ctrl+\)"
                  aria-label="Önizleme Panelini Kapat"
                  className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-subtle transition-colors"
                >
                  <PanelRightClose className="w-3.5 h-3.5 hidden lg:block" />
                  <X className="w-3.5 h-3.5 lg:hidden" />
                </button>
              )}
            </div>

            <div className="p-3 overflow-y-auto max-h-[calc(100dvh-230px)] select-text">
              {right}
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
