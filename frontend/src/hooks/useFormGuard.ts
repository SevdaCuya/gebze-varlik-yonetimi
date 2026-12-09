import { useCallback, useEffect, useState } from 'react';

const dirtyPathCounts = new Map<string, number>();
const dirtyListeners = new Set<() => void>();

function notifyDirtyListeners() {
  dirtyListeners.forEach((cb) => cb());
}

export function hasDirtyFormOnPath(path: string): boolean {
  return (dirtyPathCounts.get(path) || 0) > 0;
}

export function subscribeDirtyPaths(listener: () => void): () => void {
  dirtyListeners.add(listener);
  return () => {
    dirtyListeners.delete(listener);
  };
}

export interface UseFormGuardOptions {
  open: boolean;
  isDirty: boolean;
  isSubmitting?: boolean;
  onSave?: () => void;
  onClose: () => void;
}

/**
 * Form modalları ve sayfaları için ortak koruma katmanı:
 * - Ctrl+S / Cmd+S ile formu kaydetmeyi tetikler (tarayıcı "Sayfayı Kaydet" penceresini engeller)
 * - Kaydedilmemiş değişiklik varken tarayıcı sekmesini kapatmayı uyarır (beforeunload)
 * - Kaydedilmemiş değişiklik varken kapatma isteğinde onay durumu yönetir
 */
export function useFormGuard({
  open,
  isDirty,
  isSubmitting = false,
  onSave,
  onClose,
}: UseFormGuardOptions) {
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowDiscardConfirm(false);
    }
  }, [open]);

  // Ctrl+S / Cmd+S kısayolu
  useEffect(() => {
    if (!open || !onSave) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isSubmitting) {
          onSave();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onSave, isSubmitting]);

  // Sayfadan ayrılırken kaydedilmemiş değişiklik uyarısı & aktif sekme kirli kaydı
  useEffect(() => {
    if (!open || !isDirty) return;

    const currentPath =
      typeof window !== 'undefined' ? window.location.pathname : '';
    if (currentPath) {
      dirtyPathCounts.set(currentPath, (dirtyPathCounts.get(currentPath) || 0) + 1);
      notifyDirtyListeners();
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (currentPath) {
        const nextCount = (dirtyPathCounts.get(currentPath) || 1) - 1;
        if (nextCount <= 0) dirtyPathCounts.delete(currentPath);
        else dirtyPathCounts.set(currentPath, nextCount);
        notifyDirtyListeners();
      }
    };
  }, [open, isDirty]);

  const requestClose = useCallback(() => {
    if (isSubmitting) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [isDirty, isSubmitting, onClose]);

  const confirmDiscard = useCallback(() => {
    setShowDiscardConfirm(false);
    onClose();
  }, [onClose]);

  const cancelDiscard = useCallback(() => {
    setShowDiscardConfirm(false);
  }, []);

  return {
    showDiscardConfirm,
    requestClose,
    confirmDiscard,
    cancelDiscard,
  };
}
