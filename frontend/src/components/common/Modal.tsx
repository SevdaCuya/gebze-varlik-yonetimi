import React, { useEffect, useRef, useState, useCallback } from 'react';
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

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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

  // Body scroll kilidi (minimize edildiğinde arkaplanı incelemek için kilit serbest bırakılır)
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

  // Escape tuşu ile kapatma
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        if (isMinimized) {
          setIsMinimized(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, isMinimized, onClose]);

  // Sürükleme Başlatıcı (Mouse / Touch)
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // Butonlara tıklandığında sürükleme başlamasın
    if ((e.target as HTMLElement).closest('button')) return;

    isDraggingRef.current = true;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: dragOffset.x,
      initY: dragOffset.y,
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const deltaX = moveEvent.clientX - dragStartRef.current.startX;
      const deltaY = moveEvent.clientY - dragStartRef.current.startY;

      // Ekran dışına fırlamasını önleyecek sınırlar
      const maxRangeX = Math.max(100, window.innerWidth / 2 - 120);
      const maxRangeY = Math.max(100, window.innerHeight / 2 - 80);

      const newX = Math.max(-maxRangeX, Math.min(maxRangeX, dragStartRef.current.initX + deltaX));
      const newY = Math.max(-maxRangeY, Math.min(maxRangeY, dragStartRef.current.initY + deltaY));

      setDragOffset({ x: newX, y: newY });
    };

    const handlePointerUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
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

  // Küçültülmüş (Minimized) Durum: Arka plandaki sayfayı serbestçe kaydırıp incelemek için sağ altta yüzen çubuk
  if (isMinimized) {
    const minimizedPill = (
      <aside
        aria-label="Küçültülmüş İnceleme Penceresi"
        className="fixed bottom-5 right-5 z-[10000] flex items-center gap-3 px-4 py-2.5 bg-white dark:bg-[#111c33] border border-teal-500/70 shadow-2xl rounded-2xl animate-page-enter text-slate-800 dark:text-slate-100"
      >
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 text-left group"
          title="Pencereyi yeniden aç ve incelemeye devam et"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse" />
          <div className="max-w-[240px] truncate">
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
    );
    return createPortal(minimizedPill, document.body);
  }

  // Standart Açık Durum: Viewport güvenli, asla yukarı taşmayan, sürüklenebilir ve sayfa inceleme için küçültülebilir modal
  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] overflow-y-auto overscroll-contain flex justify-center items-start pt-6 sm:pt-10 md:pt-12 pb-12 px-3 sm:px-4"
      role="presentation"
    >
      {/* Arka Plan Karartma (Hafif saydam, arkaplanı görmeyi sağlar) */}
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sürüklenebilir ve Viewport Garantili Modal Kutusu */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        style={{
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
          transition: isDraggingRef.current ? 'none' : 'transform 0.15s ease-out',
        }}
        className={`relative w-full ${maxWidthClass} text-left bg-white dark:bg-[#111c33] rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col max-h-[calc(100vh-3rem)] sm:max-h-[calc(100vh-4.5rem)] z-10 animate-page-enter select-text`}
      >
        {/* Sürüklenebilir Başlık Alanı (Header Asla Ekrandan Taşmaz, Sabittir) */}
        <div
          onPointerDown={handlePointerDown}
          onDoubleClick={handleResetPosition}
          title="Başlıktan tutarak pencereyi ekranda dilediğiniz yere sürükleyebilirsiniz (Çift tık: Merkeze al)"
          className="px-5 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/95 dark:bg-slate-900/90 flex items-center justify-between shrink-0 rounded-t-2xl cursor-grab active:cursor-grabbing select-none"
        >
          <div className="min-w-0 pr-3 flex items-center gap-2.5">
            <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0 opacity-70" />
            <div className="min-w-0">
              <h3 id="modal-title" className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Kontrol Butonları: Merkeze Sıfırla + Arka Planı İncelemek İçin Küçült + Kapat */}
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
              title="Arka Planı İncelemek İçin Küçült (Arka plandaki sayfayı kaydırabilirsiniz)"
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

        {/* İçerik Gövdesi: Dikey Kaydırılabilir, Asla Başlığı İtmez */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 overscroll-contain text-slate-800 dark:text-slate-200">
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default Modal;
