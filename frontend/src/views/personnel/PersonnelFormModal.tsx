import React, { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/common/FormField';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useFormGuard } from '../../hooks/useFormGuard';
import { useToast } from '../../context/ToastContext';
import { personnelService } from '../../services/personnelService';
import { hierarchyService } from '../../services/hierarchyService';
import { Personnel } from '../../types/personnel';
import { UserCheck, UserPlus } from 'lucide-react';

interface PersonnelFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (saved: Personnel) => void;
  personnelToEdit?: Personnel | null;
}

export const PersonnelFormModal: React.FC<PersonnelFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  personnelToEdit = null,
}) => {
  const { showToast } = useToast();
  const isEdit = personnelToEdit !== null;

  const [registrationNumber, setRegistrationNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [subUnitId, setSubUnitId] = useState<number | ''>('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ firstName?: string; lastName?: string; email?: string }>({});

  // Lookups
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-for-personnel'],
    queryFn: hierarchyService.getDepartments,
    enabled: isOpen,
  });

  const { data: subUnits = [] } = useQuery({
    queryKey: ['sub-units-for-personnel', departmentId],
    queryFn: () => hierarchyService.getSubUnits(departmentId ? Number(departmentId) : undefined),
    enabled: Boolean(isOpen && departmentId),
  });

  useEffect(() => {
    if (personnelToEdit) {
      setRegistrationNumber(personnelToEdit.registrationNumber || '');
      setFirstName(personnelToEdit.firstName || '');
      setLastName(personnelToEdit.lastName || '');
      setTitle(personnelToEdit.title || '');
      setDepartmentId(personnelToEdit.departmentId || '');
      setSubUnitId(personnelToEdit.subUnitId || '');
      setPhone(personnelToEdit.phone || '');
      setEmail(personnelToEdit.email || '');
    } else {
      setRegistrationNumber('');
      setFirstName('');
      setLastName('');
      setTitle('');
      setDepartmentId('');
      setSubUnitId('');
      setPhone('');
      setEmail('');
    }
    setIsDirty(false);
    setFieldErrors({});
  }, [personnelToEdit, isOpen]);

  const submitForm = useCallback(async () => {
    const nextErrors: { firstName?: string; lastName?: string; email?: string } = {};
    if (!firstName.trim()) nextErrors.firstName = 'Personel adı zorunludur.';
    if (!lastName.trim()) nextErrors.lastName = 'Personel soyadı zorunludur.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Geçerli bir e-posta adresi giriniz.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      showToast('Lütfen zorunlu ve hatalı alanları kontrol edin.', 'warning');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const payload: Partial<Personnel> = {
        registrationNumber: registrationNumber.trim() || undefined,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        title: title.trim() || undefined,
        departmentId: departmentId ? Number(departmentId) : undefined,
        subUnitId: subUnitId ? Number(subUnitId) : undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      };

      let result: Personnel;
      if (isEdit && personnelToEdit) {
        result = await personnelService.update(personnelToEdit.id, payload);
        showToast(`'${result.fullName}' personeli başarıyla güncellendi.`);
      } else {
        result = await personnelService.create(payload);
        showToast(`'${result.fullName}' personeli başarıyla sisteme eklendi (Sicil: ${result.registrationNumber}).`);
      }
      setIsDirty(false);
      onSuccess(result);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'İşlem sırasında bir hata oluştu.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    departmentId,
    email,
    firstName,
    isEdit,
    lastName,
    onClose,
    onSuccess,
    personnelToEdit,
    phone,
    registrationNumber,
    showToast,
    subUnitId,
    title,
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

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={requestClose}
        title={isEdit ? `Personel Bilgilerini Düzenle (${personnelToEdit?.registrationNumber})` : 'Yeni Belediye Personeli Ekle'}
        subtitle="Gebze Belediyesi personel rehberi ve zimmet sorumlusu kayıt formu"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5">
            1. Kimlik ve Görev Bilgileri
          </h4>
          {/* Ad & Soyad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Adı" htmlFor="personnel-first-name" required error={fieldErrors.firstName}>
              {(a11y) => (
                <input
                  type="text"
                  required
                  id="personnel-first-name"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.firstName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30 focus:border-brand-600'
                  }`}
                  placeholder="Örn: Ahmet"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.firstName) setFieldErrors((p) => ({ ...p, firstName: undefined }));
                  }}
                />
              )}
            </FormField>

            <FormField label="Soyadı" htmlFor="personnel-last-name" required error={fieldErrors.lastName}>
              {(a11y) => (
                <input
                  type="text"
                  required
                  id="personnel-last-name"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.lastName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30 focus:border-brand-600'
                  }`}
                  placeholder="Örn: Yılmaz"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.lastName) setFieldErrors((p) => ({ ...p, lastName: undefined }));
                  }}
                />
              )}
            </FormField>
          </div>

          {/* Sicil No & Görevi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Sicil Numarası"
              htmlFor="personnel-reg-no"
              hint={isEdit ? undefined : 'Boş bırakılırsa otomatik üretilir (SCL-XXXX).'}
            >
              <input
                type="text"
                id="personnel-reg-no"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none font-mono"
                placeholder={isEdit ? '' : 'Boş bırakılırsa otomatik üretilir (SCL-XXXX)'}
                value={registrationNumber}
                onChange={(e) => {
                  setRegistrationNumber(e.target.value);
                  setIsDirty(true);
                }}
              />
            </FormField>

            <FormField label="Görevi / Ünvanı" htmlFor="personnel-title">
              <input
                type="text"
                id="personnel-title"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                placeholder="Örn: Kıdemli Yazılım Mühendisi"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsDirty(true);
                }}
              />
            </FormField>
          </div>

          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 pt-1">
            2. Kurumsal Birim ve İletişim
          </h4>

          {/* Müdürlük & Alt Birim */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Müdürlük" htmlFor="personnel-department-id">
              <select
                id="personnel-department-id"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-brand-500/30 focus:outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value ? Number(e.target.value) : '');
                  setSubUnitId('');
                  setIsDirty(true);
                }}
              >
                <option value="">Müdürlük Seçiniz ({departments.length})</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Alt Birim" htmlFor="personnel-sub-unit-id">
              <select
                id="personnel-sub-unit-id"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-brand-500/30 focus:outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400"
                value={subUnitId}
                disabled={!departmentId || subUnits.length === 0}
                onChange={(e) => {
                  setSubUnitId(e.target.value ? Number(e.target.value) : '');
                  setIsDirty(true);
                }}
              >
                <option value="">{subUnits.length === 0 ? 'Alt Birim Yok' : 'Alt Birim Seçiniz'}</option>
                {subUnits.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {/* İletişim: Telefon & E-posta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Dahili / Telefon" htmlFor="personnel-phone">
              <input
                type="text"
                id="personnel-phone"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                placeholder="Örn: 0262 642 06 00"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setIsDirty(true);
                }}
              />
            </FormField>

            <FormField label="Kurumsal E-posta" htmlFor="personnel-email" error={fieldErrors.email}>
              {(a11y) => (
                <input
                  type="email"
                  id="personnel-email"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.email
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30'
                  }`}
                  placeholder="Örn: ahmet.yilmaz@gebze.bel.tr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                />
              )}
            </FormField>
          </div>

          {/* Yapışkan Alt Eylem Çubuğu */}
          <div className="sticky bottom-0 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-3.5 bg-surface/95 backdrop-blur-[2px] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 z-10">
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              Hızlı kaydet: <kbd className="px-1.5 py-0.5 bg-subtle border border-slate-200 dark:border-slate-700 rounded font-mono">Ctrl+S</kbd>
            </span>
            <div className="flex justify-end gap-2 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-surface border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-subtle transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isEdit ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {isSubmitting ? 'Kaydediliyor...' : isEdit ? 'Değişiklikleri Kaydet' : 'Personeli Kaydet'}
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
        title="Kaydedilmemiş Değişiklikler Var"
        description="Formda yaptığınız değişiklikler henüz kaydedilmedi. Çıkarsanız değişiklikler silinecektir."
        confirmLabel="Değişiklikleri At ve Kapat"
        cancelLabel="Düzenlemeye Dön"
      />
    </>
  );
};

