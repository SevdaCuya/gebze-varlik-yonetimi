import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { StateIllustration } from './StateIllustration';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
  disabled?: boolean;
  error?: string | null;
  children?: React.ReactNode;
}

/**
 * Standart onay / kritik işlem diyalogu.
 * Silme, durum değişikliği ve kaydedilmemiş form çıkışı onaylarında ortak kullanılır.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  confirmLabel = 'Onayla',
  cancelLabel = 'Vazgeç',
  variant = 'danger',
  isLoading = false,
  disabled = false,
  error,
  children,
}) => {
  const iconWrapClass =
    variant === 'danger'
      ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800'
      : variant === 'warning'
        ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800'
        : 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/60 dark:text-brand-300 dark:border-brand-800';

  const illustrationVariant =
    variant === 'danger'
      ? 'confirm-danger'
      : variant === 'warning'
        ? 'confirm-warning'
        : 'confirm-primary';

  const buttonVariant =
    variant === 'danger' ? 'danger' : 'primary';

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onClose}
      title={title}
      subtitle={subtitle}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconWrapClass}`}
          >
            <StateIllustration variant={illustrationVariant} className="w-5 h-5" />
          </div>
          <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5 flex-1">
            {description}
          </div>
        </div>

        {children}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={buttonVariant}
            onClick={onConfirm}
            isLoading={isLoading}
            disabled={disabled || isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
