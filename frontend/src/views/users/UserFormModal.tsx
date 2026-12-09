import React, { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/common/FormField';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useFormGuard } from '../../hooks/useFormGuard';
import { useToast } from '../../context/ToastContext';
import { userService } from '../../services/userService';
import { hierarchyService } from '../../services/hierarchyService';
import { personnelService } from '../../services/personnelService';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';
import { UserResponse } from '../../types/user';
import { UserPlus, UserCheck, Check, Copy } from 'lucide-react';

interface UserFormModalProps {
  userToEdit: UserResponse | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (createdPassword?: string | null) => void;
}

export const UserFormModal: React.FC<UserFormModalProps> = ({
  userToEdit,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const isEdit = userToEdit !== null;

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('STAFF');
  const [tmyRole, setTmyRole] = useState<string>('');
  const [departmentId, setDepartmentId] = useState<number | ''>('');
  const [personnelId, setPersonnelId] = useState<number | ''>('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdTempPassword, setCreatedTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; fullName?: string; email?: string }>({});

  // Lookups
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-for-user'],
    queryFn: hierarchyService.getDepartments,
    enabled: isOpen,
  });

  const loadPersonnelOptions = async (query: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await personnelService.getAll({ q: query || undefined, size: 10 });
    return res.items.map((p) => ({
      id: p.id,
      label: p.fullName,
      subLabel: `${p.title || 'Personel'} • ${p.departmentName || 'Birim Yok'}`,
      badge: p.registrationNumber,
    }));
  };

  useEffect(() => {
    setCreatedTempPassword(null);
    setCopied(false);
    if (userToEdit) {
      setUsername(userToEdit.username);
      setFullName(userToEdit.fullName);
      setEmail(userToEdit.email);
      setRole(userToEdit.role);
      setTmyRole(userToEdit.tmyRole || '');
      setDepartmentId(userToEdit.departmentId || '');
      setPersonnelId(userToEdit.personnelId || '');
      setIsActive(userToEdit.isActive);
      setPassword('');
    } else {
      setUsername('');
      setFullName('');
      setEmail('');
      setRole('STAFF');
      setTmyRole('');
      setDepartmentId('');
      setPersonnelId('');
      setIsActive(true);
      setPassword('');
    }
    setIsDirty(false);
    setFieldErrors({});
  }, [userToEdit, isOpen]);

  const handleCopy = () => {
    if (createdTempPassword) {
      navigator.clipboard.writeText(createdTempPassword);
      setCopied(true);
      showToast('Geçici şifre kopyalandı.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCloseAll = () => {
    setCreatedTempPassword(null);
    setCopied(false);
    setIsDirty(false);
    onClose();
  };

  const submitForm = useCallback(async () => {
    const nextErrors: { username?: string; fullName?: string; email?: string } = {};
    if (!isEdit && username.trim().length < 3) {
      nextErrors.username = 'Kullanıcı adı en az 3 karakter olmalıdır.';
    }
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Ad soyad alanı zorunludur.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Geçerli bir kurumsal e-posta adresi giriniz.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      showToast('Lütfen zorunlu ve hatalı alanları kontrol edin.', 'warning');
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      if (isEdit && userToEdit) {
        await userService.update(userToEdit.id, {
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          tmyRole: tmyRole || null,
          departmentId: departmentId ? Number(departmentId) : null,
          personnelId: personnelId ? Number(personnelId) : null,
          isActive,
        });
        showToast(`'${userToEdit.username}' kullanıcısı başarıyla güncellendi.`);
        setIsDirty(false);
        onSuccess();
        onClose();
      } else {
        const res = await userService.create({
          username: username.trim(),
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          tmyRole: tmyRole || null,
          departmentId: departmentId ? Number(departmentId) : null,
          personnelId: personnelId ? Number(personnelId) : null,
          password: password || undefined,
        });
        showToast(`'${username}' kullanıcısı oluşturuldu.`);
        setIsDirty(false);
        onSuccess(res.temporaryPassword);
        if (res.temporaryPassword) {
          setCreatedTempPassword(res.temporaryPassword);
        } else {
          onClose();
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Kullanıcı işlemi başarısız oldu.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    departmentId,
    email,
    fullName,
    isActive,
    isEdit,
    onClose,
    onSuccess,
    password,
    personnelId,
    role,
    showToast,
    tmyRole,
    userToEdit,
    username,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitForm();
  };

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } = useFormGuard({
    open: isOpen && !createdTempPassword,
    isDirty,
    isSubmitting,
    onSave: () => {
      void submitForm();
    },
    onClose,
  });

  if (!isOpen) return null;

  if (createdTempPassword) {
    return (
      <Modal isOpen={isOpen} onClose={handleCloseAll} title="Kullanıcı Oluşturuldu" maxWidth="md">
        <div className="space-y-4 py-2">
          <div className="text-center space-y-1">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <Check className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-900">Kullanıcı Hesabı Oluşturuldu</div>
            <div className="text-xs text-slate-500">
              Sistem tarafından üretilen <strong className="text-slate-800">Geçici Sistem Şifresi</strong> aşağıdadır:
            </div>
          </div>

          <div className="p-3 bg-slate-100 border border-slate-300 rounded-xl flex items-center justify-between font-mono text-sm font-bold text-slate-800">
            <span>{createdTempPassword}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 hover:bg-white rounded-lg border border-slate-300 transition-colors flex items-center gap-1 text-xs text-slate-600"
              title="Panoya Kopyala"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Kopyalandı' : 'Kopyala'}
            </button>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleCloseAll}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg shadow-sm"
            >
              Şifreyi Kopyaladım, Kapat
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={requestClose}
        title={isEdit ? `Kullanıcı Düzenle: ${userToEdit.username}` : 'Yeni Kullanıcı Hesabı Tanımla'}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5">
            1. Hesap Bilgileri ve Sistem Rolü
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Kullanıcı Adı"
              htmlFor="user-username-input"
              required
              error={fieldErrors.username}
            >
              {(a11y) => (
                <input
                  type="text"
                  id="user-username-input"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none font-mono disabled:bg-slate-100 dark:disabled:bg-slate-800 ${
                    fieldErrors.username
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30'
                  }`}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: undefined }));
                  }}
                  disabled={isEdit}
                  required
                  placeholder="orn: fatih_koc"
                />
              )}
            </FormField>

            <FormField
              label="Ad Soyad"
              htmlFor="user-fullname-input"
              required
              error={fieldErrors.fullName}
            >
              {(a11y) => (
                <input
                  type="text"
                  id="user-fullname-input"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.fullName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30'
                  }`}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  required
                  placeholder="Adı Soyadı"
                />
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="E-Posta Adresi"
              htmlFor="user-email-input"
              required
              error={fieldErrors.email}
            >
              {(a11y) => (
                <input
                  type="email"
                  id="user-email-input"
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:outline-none ${
                    fieldErrors.email
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30'
                  }`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setIsDirty(true);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  required
                  placeholder="kullanici@gebze.bel.tr"
                />
              )}
            </FormField>

            <FormField label="Sistem Rolü" htmlFor="user-role-select" required>
              <select
                id="user-role-select"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none font-semibold"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setIsDirty(true);
                }}
                required
              >
                <option value="ADMIN">Sistem Yöneticisi (ADMIN)</option>
                <option value="DEPT_MANAGER">Müdürlük Yöneticisi (DEPT_MANAGER)</option>
                <option value="STAFF">Saha / Taşınır Personeli (STAFF)</option>
                <option value="AUDITOR">İç Denetçi / Müfettiş (AUDITOR)</option>
                <option value="VIEWER">Görüntüleyici (VIEWER)</option>
              </select>
            </FormField>
          </div>

          <div>
            <FormField label="TMY Mevzuat Görevi (Mali Rol)" htmlFor="user-tmy-role-select">
              <select
                id="user-tmy-role-select"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                value={tmyRole}
                onChange={(e) => {
                  setTmyRole(e.target.value);
                  setIsDirty(true);
                }}
              >
                <option value="">Tanımsız / Standart</option>
                <option value="HARCAMA_YETKILISI">Harcama Yetkilisi (Birim Amiri)</option>
                <option value="GERCEKLESTIRME_GOREVLISI">Gerçekleştirme Görevlisi</option>
                <option value="TASINIR_KAYIT_YETKILISI">Taşınır Kayıt Yetkilisi (TKY)</option>
                <option value="TASINIR_KONTROL_YETKILISI">Taşınır Kontrol Yetkilisi (TKoY)</option>
              </select>
            </FormField>
          </div>

          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 pt-1">
            2. Birim Bağlantısı ve Güvenlik
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Bağlı Müdürlük" htmlFor="user-dept-select">
              <select
                id="user-dept-select"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(Number(e.target.value) || '');
                  setIsDirty(true);
                }}
              >
                <option value="">Tüm Kurum / Seçimsiz</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="İlişkili Personel (Rehber)" htmlFor="user-person-select">
              <AsyncSearchSelect
                id="user-person-select"
                placeholder="Personel Bağlantısı Yok"
                searchPlaceholder="Personel adı veya sicil no..."
                value={personnelId}
                loadOptions={loadPersonnelOptions}
                onChange={(val) => {
                  setPersonnelId(val ? Number(val) : '');
                  setIsDirty(true);
                }}
              />
            </FormField>
          </div>

          {!isEdit && (
            <FormField
              label="İlk Giriş Parolası (Opsiyonel)"
              htmlFor="user-password-input"
              hint="Boş bırakılırsa güvenli geçici şifre otomatik üretilir."
            >
              <input
                type="text"
                id="user-password-input"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500/30 focus:outline-none font-mono"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Boş bırakılırsa güvenli geçici şifre otomatik üretilir"
              />
            </FormField>
          )}

          {isEdit && (
            <div className="pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  id="user-isactive-checkbox"
                  checked={isActive}
                  onChange={(e) => {
                    setIsActive(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="w-4 h-4 text-brand-600 rounded border-slate-300 dark:border-slate-700 focus:ring-brand-500"
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Hesap Aktif (Giriş Yapabilir)
                </span>
              </label>
            </div>
          )}

          <div className="sticky bottom-0 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-3.5 bg-surface/95 backdrop-blur-[2px] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 z-10">
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              Hızlı kaydet: <kbd className="px-1.5 py-0.5 bg-subtle border border-slate-200 dark:border-slate-700 rounded font-mono">Ctrl+S</kbd>
            </span>
            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-subtle rounded-lg transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                id="btn-save-user"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-lg shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                {isEdit ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                {isSubmitting ? 'Kaydediliyor...' : isEdit ? 'Değişiklikleri Kaydet' : 'Kullanıcıyı Oluştur'}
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
        description="Kullanıcı formundaki değişiklikler henüz kaydedilmedi. Çıkmak istediğinize emin misiniz?"
        confirmLabel="Değişiklikleri At ve Kapat"
        cancelLabel="Düzenlemeye Dön"
      />
    </>
  );
};

