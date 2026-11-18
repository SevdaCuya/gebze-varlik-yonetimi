import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';
import { SystemSetting } from '../../types/settings';
import {
  Settings,
  Shield,
  RefreshCw,
  Sliders,
  Info,
  Lock,
  Pencil,
  Check,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';

export const SettingsView: React.FC = () => {
  const queryClient = useQueryClient();
  const [editingSetting, setEditingSetting] = useState<SystemSetting | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editError, setEditError] = useState<string | null>(null);

  const {
    data: settings = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['settings'],
    queryFn: () => enterpriseService.getSettings(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      enterpriseService.updateSetting(key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      setEditingSetting(null);
      setEditError(null);
    },
    onError: (err: Error) => {
      setEditError(err.message || 'Ayar güncellenirken bir hata oluştu.');
    },
  });

  const handleStartEdit = (s: SystemSetting) => {
    setEditingSetting(s);
    setEditValue(s.paramValue);
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSetting) return;
    if (!editValue || editValue.trim() === '') {
      setEditError('Değer boş bırakılamaz.');
      return;
    }
    updateMutation.mutate({ key: editingSetting.paramKey, value: editValue.trim() });
  };

  // RBAC Permission Matrix
  const matrix = [
    { module: 'Demirbaş ve Varlık Listesi', admin: 'Tam Yetki', manager: 'Kendi Müdürlüğü', staff: 'Salt Okunur (Zimmetliler)', auditor: 'Tam Görünüm', viewer: 'Tüm Kurum / Kendi' },
    { module: 'Yeni Varlık Kaydı & Güncelleme', admin: '✓', manager: '✓ (Kendi Müdürlüğü)', staff: '✗', auditor: '✗', viewer: '✗' },
    { module: 'Varlık Silme (Soft-Delete)', admin: '✓', manager: '✗', staff: '✗', auditor: '✗', viewer: '✗' },
    { module: 'Konum & Birim Transferi', admin: '✓', manager: '✓ (Kendi Varlıkları)', staff: '✗', auditor: '✗', viewer: '✗' },
    { module: 'Yaşam Döngüsü FSM Geçişleri', admin: '✓', manager: '✓', staff: '✗', auditor: '✗', viewer: '✗' },
    { module: 'Zimmet Fişi Düzenleme & İade', admin: '✓', manager: '✓', staff: '✗', auditor: '✗', viewer: '✗' },
    { module: 'Bakım ve Onarım İş Emirleri', admin: '✓', manager: '✓', staff: '✗ (Erişim Yok)', auditor: 'Salt Okunur', viewer: 'Salt Okunur' },
    { module: 'Depo & Sarf Malzeme Hareketi', admin: '✓', manager: '✓', staff: '✗ (Erişim Yok)', auditor: 'Salt Okunur', viewer: 'Salt Okunur' },
    { module: 'Excel Toplu İçe Aktarım', admin: '✓ (Tüm Kurum)', manager: '✓ (Kendi Müdürlüğü)', staff: '✗ (403)', auditor: '✗ (403)', viewer: '✗ (403)' },
    { module: 'Fiziksel Sayım & Barkod Okutma', admin: '✓', manager: '✓', staff: '✗ (Erişim Yok)', auditor: '✓', viewer: 'Salt Okunur' },
    { module: 'Güvenlik & Denetim Günlüğü', admin: '✓', manager: '✗ (Erişim Yok)', staff: '✗ (Erişim Yok)', auditor: '✓', viewer: '✗ (Erişim Yok)' },
    { module: 'Kullanıcı Hesap Yönetimi', admin: '✓ (Tam Yetki)', manager: '✗ (Erişim Yok)', staff: '✗ (Erişim Yok)', auditor: '✗ (Erişim Yok)', viewer: '✗ (Erişim Yok)' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-slate-700" />
            Sistem Ayarları & Kurumsal Yetki Matrisi
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Genel kurumsal parametreler, oturum süreleri, güvenlik kuralları ve rol bazlı erişim denetimi (RBAC).
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isRefetching}
          className="p-2 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-xl transition-colors self-start sm:self-auto"
          title="Yenile"
        >
          <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Section 1: System Parameters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            Sistem ve İşletim Parametreleri
          </h2>
          <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
            <Lock className="w-3 h-3 text-slate-400" />
            Salt Okunur (Sunucu Yapılandırmasından Gelir)
          </span>
        </div>

        {/* Informative Note */}
        <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            Aşağıdaki sistem zaman aşımı ve güvenlik parametreleri sunucu yapılandırmasından (<code>application.properties</code> ve Spring Security) çekilmektedir. Güvenlik mimarisi gereği çalışma zamanında dinamik olarak değiştirilemez.
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-slate-500">Parametreler yükleniyor...</div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto scrollbar-thin">
              {settings.map((s) => (
                <div key={s.paramKey} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className="space-y-0.5 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {s.paramKey}
                      </span>
                      <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        {s.paramGroup}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{s.description}</div>
                    <div className="text-[11px] text-slate-400 font-mono">Yapılandırma Kaydı: {s.updatedAt}</div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5">
                      {s.paramGroup === 'AMORTISMAN' ? (
                        <span className="text-emerald-700 font-extrabold">{s.paramValue} Yıl</span>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-slate-400" />
                          {s.paramValue}
                        </>
                      )}
                    </span>
                    {s.paramGroup === 'AMORTISMAN' && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold border border-teal-200 transition-colors"
                        title="Faydalı Ömür Değerini Güncelle (Muhasebe Yetkisi)"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Düzenle
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Security & RBAC Permission Matrix */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-600" />
          Kurumsal Rol Yetki Matrisi (RBAC Güvenlik Tablosu)
        </h2>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto scrollbar-thin">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="px-4 py-3">Modül / İşlem</th>
                  <th className="px-4 py-3 text-rose-700 font-bold">ADMIN</th>
                  <th className="px-4 py-3 text-blue-700 font-bold">DEPT_MANAGER</th>
                  <th className="px-4 py-3 text-teal-700 font-bold">STAFF</th>
                  <th className="px-4 py-3 text-purple-700 font-bold">AUDITOR</th>
                  <th className="px-4 py-3 text-slate-700 font-bold">VIEWER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {matrix.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.module}</td>
                    <td className="px-4 py-3 text-slate-800">{row.admin}</td>
                    <td className="px-4 py-3 text-slate-700">{row.manager}</td>
                    <td className="px-4 py-3 text-slate-600">{row.staff}</td>
                    <td className="px-4 py-3 text-slate-600">{row.auditor}</td>
                    <td className="px-4 py-3 text-slate-600">{row.viewer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Amortisman / Faydalı Ömür Güncelleme Modalı */}
      <Modal
        isOpen={editingSetting != null}
        onClose={() => setEditingSetting(null)}
        title="Faydalı Ömür Parametresini Güncelle"
        subtitle={editingSetting ? `${editingSetting.paramKey} — ${editingSetting.description}` : ''}
        maxWidth="md"
      >
        {editingSetting && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">Muhasebe & Mali Hizmetler Uyarı:</p>
              <p className="mt-1">
                Faydalı ömür tablosunda yapılan değişiklikler amortisman hesaplamalarını doğrudan etkiler.
                Yıllık amortisman oranı <code>100 / Faydalı Ömür</code> formülü ile hesaplanır.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Faydalı Ömür (Yıl)
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
                required
              />
            </div>

            {editError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                {editError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingSetting(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-200"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-xs disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {updateMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
