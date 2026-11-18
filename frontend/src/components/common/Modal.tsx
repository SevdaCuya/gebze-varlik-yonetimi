import React, { useEffect, useRef, useState, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Maximize2, RotateCcw, GripHorizontal } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

// Birden fazla modal üst üste bindiğinde sayfa kaydırma kilidini senkronize tutan sayaç
let activeModalCount = 0;

// Küçültülmüş pencerelerin üst üste binmemesi için dikey sıralama kayıt defteri
const minimizedModalRegistry: string[] = [];
const minimizedListeners = new Set<() => void>();

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
}) => {
  const modalId = useId();
  const [isMinimized, setIsMinimized] = useState(false);
  const [, setMinimizedRevision] = useState(0);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const modalRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number }>({
    startX: 0,
    startY: 0,
    initX: 0,
    initY: 0,
  });

  // Modal her yeni açıldığında konumu merkeze sıfırla ve minimize durumunu kaldır
  useEffect(() => {
    if (isOpen) {
      setDragOffset({ x: 0, y: 0 });
      setIsMinimized(false);
    }
  }, [isOpen]);

  // Küçültülmüş pencerelerin dikey hizalama indeksi senkronizasyonu
  useEffect(() => {
    const notify = () => setMinimizedRevision((r) => r + 1);
    minimizedListeners.add(notify);

    if (isMinimized && isOpen) {
      if (!minimizedModalRegistry.includes(modalId)) {
        minimizedModalRegistry.push(modalId);
        notify();
      }
    } else {
      const idx = minimizedModalRegistry.indexOf(modalId);
      if (idx !== -1) {
        minimizedModalRegistry.splice(idx, 1);
        notify();
      }
    }

    return () => {
      minimizedListeners.delete(notify);
      const idx = minimizedModalRegistry.indexOf(modalId);
      if (idx !== -1) {
        minimizedModalRegistry.splice(idx, 1);
        notify();
      }
    };
  }, [isMinimized, isOpen, modalId]);

  // Body scroll kilidi (minimize edildiğinde arkaplanı serbestçe incelemek için kilit serbest bırakılır)
  useEffect(() => {
    if (!isOpen) return;

    if (!isMinimized) {
      activeModalCount++;
      if (activeModalCount === 1) {
        document.body.style.overflow = 'hidden';
      }
    } else {
      if (activeModalCount > 0) {
        activeModalCount--;
        if (activeModalCount === 0) {
          document.body.style.overflow = 'unset';
        }
      }
    }

    return () => {
      if (!isMinimized) {
        activeModalCount = Math.max(0, activeModalCount - 1);
        if (activeModalCount === 0) {
          document.body.style.overflow = 'unset';
        }
      }
    };
  }, [isOpen, isMinimized]);

  // Klavye Kontrolleri: Escape ve Odak Tuzağı (Focus Trap)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMinimized) {
          setIsMinimized(false);
        } else {
          onClose();
        }
        return;
      }

      // Odak Tuzağı (Tab / Shift+Tab)
      if (e.key === 'Tab' && !isMinimized && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isMinimized, onClose]);

  // Modern Pointer Capture Sürükleme Başlatıcı (Mouse & Touch Çakışmasız)
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;

    isDraggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: dragOffset.x,
      initY: dragOffset.y,
    };
  }, [dragOffset]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;

    const deltaX = e.clientX - dragStartRef.current.startX;
    const deltaY = e.clientY - dragStartRef.current.startY;

    const maxRangeX = Math.max(100, window.innerWidth / 2 - 120);
    const maxRangeY = Math.max(100, window.innerHeight / 2 - 80);

    const newX = Math.max(-maxRangeX, Math.min(maxRangeX, dragStartRef.current.initX + deltaX));
    const newY = Math.max(-maxRangeY, Math.min(maxRangeY, dragStartRef.current.initY + deltaY));

    setDragOffset({ x: newX, y: newY });
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture zaten serbest bırakılmış olabilir
    }
  }, []);

  const handleResetPosition = () => {
    setDragOffset({ x: 0, y: 0 });
  };

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  const minimizedIndex = Math.max(0, minimizedModalRegistry.indexOf(modalId));
  const bottomOffsetRem = 1.25 + minimizedIndex * 3.75;

  return createPortal(
    <>
      {/* Küçültülmüş (Minimized) Durum: Arka plandaki sayfayı incelemek için sağ altta dikey sıralı çubuk */}
      {isMinimized && (
        <aside
          aria-label={`Küçültülmüş Pencere: ${title}`}
          style={{ bottom: `${bottomOffsetRem}rem` }}
          className="fixed right-5 z-[10000] flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-[#111c33] border border-teal-500/70 shadow-2xl rounded-2xl animate-page-enter text-slate-800 dark:text-slate-100 transition-all duration-200"
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2 text-left group"
            title="Pencereyi yeniden aç ve form/işlem içeriğine devam et"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse" />
            <div className="max-w-[220px] truncate">
              <p className="text-xs font-bold truncate text-slate-900 dark:text-white group-hover:text-teal-600">
                {title}
              </p>
              <p className="text-[10px] text-teal-600 dark:text-teal-400 font-medium">
                İncelemek için büyüt
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title="Genişlet"
              className="p-1.5 text-slate-500 hover:text-teal-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Kapat"
              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Standart Açık Durum: Viewport güvenli, asla yukarı taşmayan, DOM formu koruyan modal kutusu */}
      <div
        className={`fixed inset-0 z-[9999] overflow-y-auto overscroll-contain flex justify-center items-start pt-6 sm:pt-10 md:pt-12 pb-12 px-3 sm:px-4 ${
          isMinimized ? 'hidden pointer-events-none' : ''
        }`}
        role="presentation"
        aria-hidden={isMinimized}
      >
        {/* Arka Plan Karartma */}
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Sürüklenebilir ve Viewport Garantili Modal Kutusu */}
        <div
          ref={modalRef}
          role="dialog"
          aria-modal={!isMinimized}
          aria-labelledby="modal-title"
          style={{
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
            transition: isDraggingRef.current ? 'none' : 'transform 0.15s ease-out',
          }}
          className={`relative w-full ${maxWidthClass} text-left bg-white dark:bg-[#111c33] rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col max-h-[calc(100vh-3rem)] sm:max-h-[calc(100vh-4.5rem)] z-10 animate-page-enter select-text`}
        >
          {/* Sürüklenebilir Başlık Alanı (touch-none ile mobil kaydırma çakışması önlenir) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleResetPosition}
            title="Başlıktan tutarak pencereyi ekranda dilediğiniz yere sürükleyebilirsiniz (Çift tık: Merkeze al)"
            className="px-5 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/90 flex items-center justify-between shrink-0 rounded-t-2xl cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <div className="min-w-0 pr-3 flex items-center gap-2.5">
              <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0 opacity-70" />
              <div className="min-w-0">
                <h3
                  id="modal-title"
                  className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate"
                >
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Kontrol Butonları */}
            <div className="flex items-center gap-1 shrink-0">
              {(dragOffset.x !== 0 || dragOffset.y !== 0) && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  title="Pencereyi Merkeze Sıfırla"
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                title="Arka Planı İncelemek İçin Küçült (Form verileriniz korunur, sayfa serbest kaydırılır)"
                aria-label="Pencereyi Küçült"
                className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 rounded-lg hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors ml-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* İçerik Gövdesi: Dikey Kaydırılabilir, Asla Başlığı İtmez, DOM Formu Korunur */}
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 overscroll-contain text-slate-800 dark:text-slate-200">
            {children}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export default Modal;
