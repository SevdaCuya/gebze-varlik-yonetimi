import React, { useEffect, useRef, useState, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Maximize2, RotateCcw, GripHorizontal, Eye, EyeOff } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
  variant?: 'dialog' | 'drawer';
}

// Birden fazla modal üst üste bindiğinde sayfa kaydırma kilidini senkronize tutan sayaç
let activeModalCount = 0;

// Küçültülmüş pencerelerin üst üste binmemesi için dikey sıralama kayıt defteri
const minimizedModalRegistry: string[] = [];
const minimizedListeners = new Set<() => void>();

// Açık veya küçültülmüş modalı olan sayfaların kayıt defteri (Masaüstü Çoklu Pencere Yöneticisi)
export const activeModalPaths = new Set<string>();
const modalPathListeners = new Set<() => void>();

export function registerModalPath(path: string) {
  activeModalPaths.add(path);
  modalPathListeners.forEach((fn) => fn());
}

export function unregisterModalPath(path: string) {
  activeModalPaths.delete(path);
  modalPathListeners.forEach((fn) => fn());
}

export function subscribeModalPaths(fn: () => void) {
  modalPathListeners.add(fn);
  return () => {
    modalPathListeners.delete(fn);
  };
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
  variant = 'dialog',
}) => {
  const modalId = useId();
  const titleId = `modal-title-${modalId}`;
  const [isMinimized, setIsMinimized] = useState(false);
  const [isInspectMode, setIsInspectMode] = useState(false);
  const [, setMinimizedRevision] = useState(0);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isDraggingRef = useRef(false);

  // Modal açıldığında odak kaydını al, içeriye odak taşı; kapanınca önceki öğeye odak geri döndür
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const raf = window.requestAnimationFrame(() => {
        if (!modalRef.current) return;
        if (modalRef.current.contains(document.activeElement)) return;
        const firstFocusable = modalRef.current.querySelector<HTMLElement>(
          'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (firstFocusable) {
          firstFocusable.focus();
        } else {
          modalRef.current.focus();
        }
      });
      return () => {
        window.cancelAnimationFrame(raf);
      };
    }

    const prev = previousFocusRef.current;
    if (prev && prev.isConnected) {
      prev.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  // Modal her yeni açıldığında konumu tam merkeze sıfırla ve modları varsayılana çek
  useEffect(() => {
    if (isOpen) {
      setDragOffset({ x: 0, y: 0 });
      setIsMinimized(false);
      setIsInspectMode(false);
    }
  }, [isOpen]);

  // Modalı açan sayfanın yolunu kaydet (sayfa değişse de açık/küçültülmüş pencereler masaüstünde korunur)
  const originPathRef = useRef(window.location.pathname);
  useEffect(() => {
    const originPath = originPathRef.current;
    if (isOpen) {
      registerModalPath(originPath);
    } else {
      unregisterModalPath(originPath);
    }
    return () => {
      unregisterModalPath(originPath);
    };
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

  // Body scroll kilidi:
  // İnceleme modu (isInspectMode) veya küçültülmüş modda (isMinimized) arkaplan serbestçe kaydırılabilir!
  useEffect(() => {
    if (!isOpen) return;

    const shouldLock = !isMinimized && !isInspectMode;

    if (shouldLock) {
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
      if (shouldLock) {
        activeModalCount = Math.max(0, activeModalCount - 1);
        if (activeModalCount === 0) {
          document.body.style.overflow = 'unset';
        }
      }
    };
  }, [isOpen, isMinimized, isInspectMode]);

  // Klavye Kontrolleri: Escape ve Odak Tuzağı (Focus Trap)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMinimized) {
          setIsMinimized(false);
        } else if (isInspectMode) {
          setIsInspectMode(false);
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
  }, [isOpen, isMinimized, isInspectMode, onClose]);

  // Rock-solid Pencere Taşıma Yöneticisi (Mouse, Touch & Pointer Unified)
  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent | React.PointerEvent) => {
    // Buton veya form elemanlarına tıklandığında taşımayı başlatma
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, a')) return;

    const clientX = 'touches' in e && e.touches.length > 0
      ? e.touches[0].clientX
      : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e && e.touches.length > 0
      ? e.touches[0].clientY
      : (e as React.MouseEvent).clientY;

    const startX = clientX;
    const startY = clientY;
    const initX = dragOffset.x;
    const initY = dragOffset.y;

    isDraggingRef.current = true;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';

    const handleMove = (moveEvent: MouseEvent | TouchEvent | PointerEvent) => {
      const curX = 'touches' in moveEvent && moveEvent.touches.length > 0
        ? moveEvent.touches[0].clientX
        : (moveEvent as MouseEvent).clientX;
      const curY = 'touches' in moveEvent && moveEvent.touches.length > 0
        ? moveEvent.touches[0].clientY
        : (moveEvent as MouseEvent).clientY;

      const deltaX = curX - startX;
      const deltaY = curY - startY;

      // Viewport güvenli sınırları: modal ekran dışına asla kaçamaz
      const maxRangeX = Math.max(100, (window.innerWidth - 120) / 2);
      const maxRangeY = Math.max(100, (window.innerHeight - 80) / 2);

      const newX = Math.max(-maxRangeX, Math.min(maxRangeX, initX + deltaX));
      const newY = Math.max(-maxRangeY, Math.min(maxRangeY, initY + deltaY));

      setDragOffset({ x: newX, y: newY });
    };

    const handleEnd = () => {
      isDraggingRef.current = false;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };

    window.addEventListener('mousemove', handleMove, { passive: false });
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
  }, [dragOffset]);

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
      {/* Küçültülmüş (Minimized) Durum: Masaüstü Görev Çubuğu (Persistent Taskbar Dock) */}
      {isMinimized && (
        <aside
          aria-label={`Küçültülmüş Pencere: ${title}`}
          style={{ bottom: `${bottomOffsetRem}rem` }}
          className="fixed right-5 z-[10000] flex items-center gap-3 px-4 py-2.5 bg-white/95 dark:bg-[#111c33]/95 backdrop-blur-md border border-teal-500 shadow-2xl rounded-2xl animate-page-enter text-slate-800 dark:text-slate-100 hover:ring-2 hover:ring-teal-400/50 transition-all duration-200"
        >
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
            title="Pencereyi ekrana geri getir ve kaldığın yerden devam et"
          >
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500" />
            </span>
            <div className="max-w-[240px] truncate">
              <p className="text-xs font-bold truncate text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
                {title}
              </p>
              <p className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1">
                <span>Masaüstü Görevi</span>
                <span>&bull;</span>
                <span className="underline">Tıkla ve Aç</span>
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title="Genişlet / Geri Yükle"
              aria-label="Pencereyi Genişlet"
              className="p-1.5 text-slate-500 hover:text-teal-600 rounded-lg hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Pencereyi Kapat"
              aria-label="Pencereyi Kapat"
              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* 
        STANDART AÇIK DURUM:
        - items-center justify-center ile ekranın TAM ORTASINDA açılır (Asla yukarı veya aşağı taşmaz)
        - overflow-hidden dış sarıcı: Dış sayfa kaydırma ile başlığın yukarı kaçması %100 engellenir
        - Başlık çubuğu sabit kalır, sadece içerik kutusu dikey kayar
        - İnceleme Modunda (isInspectMode): Arkaplan karartması kalkar ve arkaplandaki sayfa serbestçe kaydırılabilir
      */}
      <div
        className={`fixed inset-0 z-[9999] flex overflow-hidden ${
          variant === 'drawer'
            ? 'items-stretch justify-end p-0'
            : 'items-center justify-center p-3 sm:p-5'
        } ${isMinimized ? 'hidden pointer-events-none' : ''} ${
          isInspectMode ? 'pointer-events-none' : ''
        }`}
        role="presentation"
        aria-hidden={isMinimized}
      >
        {/* Arka Plan Karartma (İnceleme modunda saydamlaşır ve tıklanabilirliği engellemez) */}
        <div
          className={`fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] transition-opacity duration-200 ${
            isInspectMode ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
          onClick={onClose}
          aria-hidden="true"
        />

        {/*
          Pencere veya Sağdan Açılan Slide-Over Drawer:
        */}
        <div
          ref={modalRef}
          tabIndex={-1}
          role="dialog"
          aria-modal={!isMinimized && !isInspectMode}
          aria-labelledby={titleId}
          style={
            variant === 'drawer'
              ? undefined
              : {
                  transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
                  transition: isDraggingRef.current ? 'none' : 'transform 0.15s ease-out',
                }
          }
          className={`relative w-full ${maxWidthClass} text-left bg-white dark:bg-[#111c33] shadow-2xl border-slate-200/90 dark:border-slate-700/80 flex flex-col z-10 select-text overflow-hidden pointer-events-auto ${
            variant === 'drawer'
              ? 'h-full max-h-screen border-l animate-drawer-enter rounded-none'
              : 'rounded-xl border max-h-[min(88vh,740px)] animate-modal-enter'
          } ${isInspectMode ? 'ring-2 ring-teal-500/80 shadow-teal-900/30' : ''}`}
        >
          {/* İnceleme Modu Bilgilendirme Şeridi */}
          {isInspectMode && (
            <div className="bg-teal-600 text-white text-[11px] font-semibold px-4 py-1.5 flex items-center justify-between shrink-0 animate-fade-in">
              <span className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                İnceleme Modu Açık: Arka plandaki sayfayı serbestçe yukarı/aşağı kaydırabilirsiniz.
              </span>
              <button
                type="button"
                onClick={() => setIsInspectMode(false)}
                className="underline hover:text-teal-100 text-[11px] font-bold ml-2"
              >
                Karartmayı Aç
              </button>
            </div>
          )}

          {/* Sürüklenebilir Başlık Alanı (touch-none ile kaydırma çakışması önlenir, çift tıkla merkeze sıfırlanır) */}
          <div
            onMouseDown={handleDragStart}
            onTouchStart={handleDragStart}
            onPointerDown={handleDragStart}
            onDoubleClick={handleResetPosition}
            title="Başlıktan tutarak pencereyi ekranda dilediğiniz yere sürükleyebilirsiniz (Çift tık: Merkeze sıfırla)"
            className="px-5 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/90 flex items-center justify-between shrink-0 rounded-t-2xl cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <div className="min-w-0 pr-3 flex items-center gap-2.5">
              <span
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-300/80 dark:border-teal-700/80 shrink-0 cursor-grab active:cursor-grabbing hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors shadow-xs select-none"
                title="Pencereyi Taşımak İçin Basılı Tutup Sürükleyin (Çift tık: Merkeze sıfırla)"
              >
                <GripHorizontal className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                Taşı
              </span>
              <div className="min-w-0">
                <h3
                  id={titleId}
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
              {/* İnceleme Modu / Sayfayı Gör Butonu */}
              <button
                type="button"
                onClick={() => setIsInspectMode((prev) => !prev)}
                title={
                  isInspectMode
                    ? 'Standart moda dön (Arka planı karart)'
                    : 'Arka Planı İncele (Sayfayı kilitlemeden serbestçe kaydırmak için)'
                }
                aria-label="Arka Planı İncele"
                className={`p-1.5 rounded-lg transition-colors ${
                  isInspectMode
                    ? 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200'
                    : 'text-slate-400 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-slate-800'
                }`}
              >
                {isInspectMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>

              {/* Konum Sıfırlama Butonu */}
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

              {/* Küçült Butonu */}
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                title="Sağ alta simge durumuna küçült (Form verileriniz korunur)"
                aria-label="Pencereyi Küçült"
                className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 rounded-lg hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              {/* Kapat Butonu */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors ml-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* İçerik Gövdesi: Dikey Kaydırılabilir, Asla Başlığı İtmez, Ekrana Kusursuz Sığar */}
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
