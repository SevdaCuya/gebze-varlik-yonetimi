import React, { useState } from 'react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { assetService } from '../../services/assetService';
import { Asset } from '../../types/asset';
import { useToast } from '../../context/ToastContext';

interface ConfirmDeleteModalProps {
  asset: Asset | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (deletedId: number) => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  asset,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !asset) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const res = await assetService.delete(asset.id);
      showToast(`'${asset.name}' (${res.code}) varlığı başarıyla silindi ve arşive alındı.`);
      onSuccess(res.deletedId);
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Varlık silinirken bir hata oluştu.';
      setErrorMessage(message);
      showToast(message, 'warning');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ConfirmDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleDelete}
      variant="danger"
      title="Varlığı Sil / Arşive Al"
      subtitle="Bu işlem varlığı aktif envanterden çıkarır ve arşive taşır"
      description={
        <>
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            Bu varlık kaydını silmek istediğinize emin misiniz?
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Varlık sistemden pasife (arşive) alınacak ve aktif listelerden kaldırılacaktır.
          </p>
        </>
      }
      confirmLabel={isDeleting ? 'Siliniyor...' : 'Evet, Varlığı Sil'}
      cancelLabel="Vazgeç"
      isLoading={isDeleting}
      error={errorMessage}
    >
      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 text-xs space-y-1 text-slate-700 dark:text-slate-300">
        <div>
          <strong>Varlık Kodu:</strong>{' '}
          <span className="font-mono text-brand-700 dark:text-brand-300">{asset.code}</span>
        </div>
        <div>
          <strong>Varlık Adı:</strong>{' '}
          <span className="text-slate-900 dark:text-slate-100 font-medium">{asset.name}</span>
        </div>
        <div>
          <strong>Müdürlük:</strong> {asset.departmentName || asset.unit || '-'}
        </div>
      </div>
    </ConfirmDialog>
  );
};
