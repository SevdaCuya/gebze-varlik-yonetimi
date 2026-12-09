import React, { useCallback, useEffect, useState } from 'react';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/common/FormField';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useFormGuard } from '../../hooks/useFormGuard';
import { useToast } from '../../context/ToastContext';
import { assetService } from '../../services/assetService';
import { personnelService } from '../../services/personnelService';
import { assignmentService } from '../../services/assignmentService';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';

interface AssignmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AssignmentFormModal: React.FC<AssignmentFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [selectedAssetId, setSelectedAssetId] = useState<number | ''>('');
  const [selectedPersonId, setSelectedPersonId] = useState<number | ''>('');
  const [assigneeName, setAssigneeName] = useState('');
  const [assigneeTitle, setAssigneeTitle] = useState('');
  const [unit, setUnit] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ assetId?: string; assigneeName?: string }>({});

  useEffect(() => {
    if (!isOpen) {
      setSelectedAssetId('');
      setSelectedPersonId('');
      setAssigneeName('');
      setAssigneeTitle('');
      setUnit('');
      setLocation('');
      setNote('');
      setIsDirty(false);
      setFieldErrors({});
    }
  }, [isOpen]);

  const loadAssetOptions = async (query: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await assetService.getAll({ q: query || undefined, size: 10 });
    return res.items.map((a) => ({
      id: a.id,
      label: `${a.code} — ${a.name}`,
      subLabel: `${a.departmentName || a.unit || ''} ${a.roomNumber ? '• Oda ' + a.roomNumber : ''}`,
      badge: a.lifecycleStatus || a.status,
    }));
  };

  const loadPersonnelOptions = async (query: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await personnelService.getAll({ q: query || undefined, size: 10 });
    return res.items.map((p) => ({
      id: p.id,
      label: p.fullName,
      subLabel: `${p.title || 'Personel'} • ${p.departmentName || ''}`,
      badge: p.registrationNumber,
    }));
  };

  const handlePersonSelect = async (val: number | string | null) => {
    setIsDirty(true);
    if (val) {
      const pId = Number(val);
      setSelectedPersonId(pId);
      try {
        const person = await personnelService.getById(pId);
        setAssigneeName(person.fullName);
        setAssigneeTitle(person.title || '');
        setUnit(person.departmentName || '');
        setFieldErrors((p) => ({ ...p, assigneeName: undefined }));
      } catch (e) {
        console.error('Failed to load selected person details', e);
      }
    } else {
      setSelectedPersonId('');
      setAssigneeName('');
      setAssigneeTitle('');
      setUnit('');
    }
  };

  const submitForm = useCallback(async () => {
    const nextErrors: { assetId?: string; assigneeName?: string } = {};
    if (!selectedAssetId) {
      nextErrors.assetId = 'Lütfen zimmetlenecek demirbaşı seçin.';
    }
    if (!assigneeName.trim()) {
      nextErrors.assigneeName = 'Zimmet yapılacak personeli seçin veya adını girin.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      showToast('Lütfen zorunlu alanları doldurun.', 'warning');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const res = await assignmentService.create({
        assetId: Number(selectedAssetId),
        personnelId: selectedPersonId ? Number(selectedPersonId) : undefined,
        assigneeName: assigneeName.trim(),
        assigneeTitle,
        unit,
        location,
        note,
      });
      showToast(`${res.documentNo} numaralı zimmet fişi başarıyla oluşturuldu.`);
      setIsDirty(false);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Zimmet fişi oluşturulamadı.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    assigneeName,
    assigneeTitle,
    location,
    note,
    onClose,
    onSuccess,
    selectedAssetId,
    selectedPersonId,
    showToast,
    unit,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitForm();
  };

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } = useFormGuard({
    open: isOpen,
    isDirty,
    isSubmitting,
    onSave: () => {
      void submitForm();
    },
    onClose,
  });

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={requestClose}
        title="Yeni Zimmet Fişi Düzenle"
        subtitle="Taşınır demirbaşı belediye personeline resmi olarak zimmetleyin"
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5">
            1. Varlık ve Sorumlu Personel Seçimi
          </h4>
          {/* Varlık Seçimi */}
          <FormField
            label="Zimmetlenecek Demirbaş / Varlık"
            htmlFor="assign-asset-select"
            required
            error={fieldErrors.assetId}
          >
            <AsyncSearchSelect
              id="assign-asset-select"
              placeholder="Varlık Ara veya Seçin..."
              searchPlaceholder="Varlık kodu veya adı ile ara..."
              value={selectedAssetId}
              loadOptions={loadAssetOptions}
              onChange={(val) => {
                setSelectedAssetId(val ? Number(val) : '');
                setIsDirty(true);
                if (fieldErrors.assetId) setFieldErrors((p) => ({ ...p, assetId: undefined }));
              }}
              required
            />
          </FormField>

          {/* Personel Seçimi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Personel Rehberinden Seç"
              htmlFor="assign-person-select"
              required
              hint="Rehberden seçildiğinde ünvan ve müdürlük otomatik doldurulur."
            >
              <AsyncSearchSelect
                id="assign-person-select"
                placeholder="Rehberden Personel Seçin..."
                searchPlaceholder="Personel adı veya sicil no ile ara..."
                value={selectedPersonId}
                loadOptions={loadPersonnelOptions}
                onChange={handlePersonSelect}
              />
            </FormField>

            <FormField
              label="Zimmetli Adı Soyadı"
              htmlFor="assign-assignee-name"
              required
              error={fieldErrors.assigneeName}
            >
              {(a11y) => (
                <input
                  id="assign-assignee-name"
                  type="text"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.assigneeName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30'
                  }`}
                  value={assigneeName}
                  onChange={(e) => {
                    setAssigneeName(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.assigneeName) setFieldErrors((p) => ({ ...p, assigneeName: undefined }));
                  }}
                  placeholder="Ad Soyad"
                  required
                />
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Ünvan / Pozisyon" htmlFor="assign-assignee-title">
              <input
                id="assign-assignee-title"
                type="text"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                value={assigneeTitle}
                onChange={(e) => {
                  setAssigneeTitle(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Örn: Bilgisayar İşletmeni"
              />
            </FormField>

            <FormField label="Müdürlük / Birim" htmlFor="assign-unit">
              <input
                id="assign-unit"
                type="text"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Örn: Bilgi İşlem Müdürlüğü"
              />
            </FormField>
          </div>

          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 pt-1">
            2. Teslim Mahalli ve Notlar
          </h4>

          <FormField label="Kullanım Mahalli / Oda" htmlFor="assign-location">
            <input
              id="assign-location"
              type="text"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Örn: Ana Bina 2. Kat No: 204"
            />
          </FormField>

          <FormField label="Açıklama / Teslim Notu" htmlFor="assign-note">
            <textarea
              id="assign-note"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
              rows={2}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setIsDirty(true);
              }}
              placeholder="Kullanıcıya teslim edilme amacı, aparatları vb."
            />
          </FormField>

          <div className="sticky bottom-0 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-3.5 bg-surface/95 backdrop-blur-[2px] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 z-10">
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              Hızlı kaydet: <kbd className="px-1.5 py-0.5 bg-subtle border border-slate-200 dark:border-slate-700 rounded font-mono">Ctrl+S</kbd>
            </span>
            <div className="flex justify-end gap-2 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                className="px-4 py-2 text-sm text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-subtle rounded-lg transition-colors"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Oluşturuluyor...' : 'Zimmet Fişini Oluştur'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showDiscardConfirm}
        onClose={cancelDiscard}
        onConfirm={confirmDiscard}
        variant="warning"
        title="Kaydedilmemiş Zimmet Formu"
        description="Zimmet formundaki veriler henüz kaydedilmedi. Çıkmak istediğinize emin misiniz?"
        confirmLabel="Formu Kapat"
        cancelLabel="Düzenlemeye Dön"
      />
    </>
  );
};
