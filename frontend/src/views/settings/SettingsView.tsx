import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';
import { urbanCbsService } from '../../services/urbanCbsService';
import {
  webhookService,
  WebhookSubscription,
  WebhookDeliveryLog,
} from '../../services/webhookService';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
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
  Network,
  History,
  Trash2,
  Plus,
  Send,
  Database,
  Download,
  Globe,
  CheckCircle2,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';

export const SettingsView: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [editingSetting, setEditingSetting] = useState<SystemSetting | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editError, setEditError] = useState<string | null>(null);
  const [integrationResults, setIntegrationResults] = useState<
    Array<{ code: string; name: string; status: string; mode?: string; note?: string; latencyMs: number }>
  >([]);
  const [isCheckingIntegrations, setIsCheckingIntegrations] = useState(false);

  const handleCheckIntegrations = async () => {
    setIsCheckingIntegrations(true);
    try {
      const res = await urbanCbsService.checkNationalIntegrations();
      setIntegrationResults(res.integrations || []);
      showToast('Ulusal servis entegrasyon sağlık kontrolü tamamlandı.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Entegrasyon kontrolü başarısız oldu.';
      showToast(msg, 'error');
    } finally {
      setIsCheckingIntegrations(false);
    }
  };

  // Webhook State
  const [isWebhookModalOpen, setIsWebhookModalOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookSubscription | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [webhookEvents, setWebhookEvents] = useState<string[]>([
    'ASSET_CREATED',
    'ASSET_TRANSFERRED',
    'DISPOSAL_DECIDED',
    'ASSIGNMENT_CREATED',
  ]);
  const [webhookDesc, setWebhookDesc] = useState('');
  const [isWebhookActive, setIsWebhookActive] = useState(true);

  // Delivery Logs Modal State
  const [selectedWebhookForLogs, setSelectedWebhookForLogs] = useState<WebhookSubscription | null>(null);
  const [testingWebhookId, setTestingWebhookId] = useState<number | null>(null);

  const { data: webhooks = [], refetch: refetchWebhooks } = useQuery<WebhookSubscription[]>({
    queryKey: ['webhooks'],
    queryFn: webhookService.getSubscriptions,
  });

  const { data: deliveryLogs = [], isLoading: isLogsLoading } = useQuery<WebhookDeliveryLog[]>({
    queryKey: ['webhook-logs', selectedWebhookForLogs?.id],
    queryFn: () => webhookService.getDeliveryLogs(selectedWebhookForLogs!.id, 50),
    enabled: selectedWebhookForLogs != null,
  });

  const handleOpenCreateWebhook = () => {
    setEditingWebhook(null);
    setWebhookUrl('');
    setWebhookSecret('');
    setWebhookEvents(['ASSET_CREATED', 'ASSET_TRANSFERRED', 'DISPOSAL_DECIDED', 'ASSIGNMENT_CREATED']);
    setWebhookDesc('');
    setIsWebhookActive(true);
    setIsWebhookModalOpen(true);
  };

  const handleOpenEditWebhook = (wh: WebhookSubscription) => {
    setEditingWebhook(wh);
    setWebhookUrl(wh.targetUrl);
    setWebhookSecret('');
    setWebhookEvents(wh.subscribedEvents.split(',').map((s) => s.trim()));
    setWebhookDesc(wh.description || '');
    setIsWebhookActive(wh.isActive);
    setIsWebhookModalOpen(true);
  };

  const handleToggleEvent = (evt: string) => {
    setWebhookEvents((prev) =>
      prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]
    );
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim().startsWith('http')) {
      showToast('Hedef URL http:// veya https:// ile başlamalıdır.', 'error');
      return;
    }
    if (webhookEvents.length === 0) {
      showToast('En az bir olay seçilmelidir.', 'error');
      return;
    }

    try {
      if (editingWebhook) {
        await webhookService.updateSubscription(editingWebhook.id, {
          targetUrl: webhookUrl.trim(),
          subscribedEvents: webhookEvents.join(','),
          description: webhookDesc.trim() || undefined,
          isActive: isWebhookActive,
        });
        showToast('Webhook aboneliği güncellendi.', 'success');
      } else {
        await webhookService.createSubscription({
          targetUrl: webhookUrl.trim(),
          secretKey: webhookSecret.trim() || undefined,
          subscribedEvents: webhookEvents.join(','),
          description: webhookDesc.trim() || undefined,
        });
        showToast('Webhook aboneliği oluşturuldu.', 'success');
      }
      setIsWebhookModalOpen(false);
      refetchWebhooks();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Webhook kaydedilemedi.';
      showToast(msg, 'error');
    }
  };

  const handleDeleteWebhook = async (id: number) => {
    if (!window.confirm('Bu webhook aboneliğini ve teslimat günlüklerini silmek istediğinize emin misiniz?')) return;
    try {
      await webhookService.deleteSubscription(id);
      showToast('Webhook aboneliği silindi.', 'success');
      refetchWebhooks();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Webhook silinemedi.';
      showToast(msg, 'error');
    }
  };

  const handleTestPing = async (id: number) => {
    setTestingWebhookId(id);
    try {
      const res = await webhookService.testPing(id);
      if (res.success) {
        showToast(`Test pingi başarılı (HTTP ${res.statusCode || 200}, ${res.durationMs || 0}ms)`, 'success');
      } else {
        showToast(`Test gönderildi ancak hedef yanıtı: ${res.message || 'Durum: ' + res.statusCode}`, 'warning');
      }
      refetchWebhooks();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Beklenmeyen hata';
      showToast('Test pingi başarısız: ' + msg, 'error');
    } finally {
      setTestingWebhookId(null);
    }
  };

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
                    {s.paramGroup === 'AMORTISMAN' && isAdmin && (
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
                  <th scope="col" className="px-4 py-3">Modül / İşlem</th>
                  <th scope="col" className="px-4 py-3 text-rose-700 font-bold">ADMIN</th>
                  <th scope="col" className="px-4 py-3 text-blue-700 font-bold">DEPT_MANAGER</th>
                  <th scope="col" className="px-4 py-3 text-teal-700 font-bold">STAFF</th>
                  <th scope="col" className="px-4 py-3 text-purple-700 font-bold">AUDITOR</th>
                  <th scope="col" className="px-4 py-3 text-slate-700 font-bold">VIEWER</th>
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

      {/* 3. Kurumsal Webhook & Dış Sistem Entegrasyon Katmanı */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-700">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Webhook & Dış Sistem Entegrasyonları (EBYS / ERP / İK)
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800">
                  {webhooks.length} Abonelik
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Varlık yaratma, transfer, terkin ve zimmet hareketlerinde dış sistemlere HMAC-SHA256 imzalı HTTP POST bildirimleri
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenCreateWebhook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all self-start sm:self-center"
            >
              <Plus className="w-4 h-4" />
              Yeni Webhook Tanımla
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase border-b border-slate-200">
              <tr>
                <th scope="col" className="px-4 py-3">Hedef URL & Açıklama</th>
                <th scope="col" className="px-4 py-3">Abone Olaylar</th>
                <th scope="col" className="px-4 py-3 text-center">Durum</th>
                <th scope="col" className="px-4 py-3">Son Teslimat</th>
                <th scope="col" className="px-4 py-3 text-center">Hata</th>
                <th scope="col" className="px-4 py-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {webhooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Kayıtlı webhook aboneliği bulunmuyor. Dış sistem entegrasyonu başlatmak için "Yeni Webhook Tanımla" butonunu kullanın.
                  </td>
                </tr>
              ) : (
                webhooks.map((wh) => (
                  <tr key={wh.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 truncate max-w-xs sm:max-w-md block" title={wh.targetUrl}>
                          {wh.targetUrl}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {wh.description || 'Açıklama girilmedi'} &bull; <span className="text-slate-400">Ekleyen: {wh.createdBy}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {wh.subscribedEvents.split(',').map((evt, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {evt.trim()}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${wh.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${wh.isActive ? 'bg-emerald-600' : 'bg-slate-400'}`} />
                        {wh.isActive ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {wh.lastDeliveryAt ? (
                        <div>
                          <span className={`font-mono font-bold text-[11px] ${wh.lastStatusCode && wh.lastStatusCode >= 200 && wh.lastStatusCode < 300
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                            }`}>
                            HTTP {wh.lastStatusCode}
                          </span>
                          <p className="text-[10px] text-slate-400">{wh.lastDeliveryAt}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Henüz teslimat yok</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${wh.failureCount === 0 ? 'bg-slate-100 text-slate-600' : 'bg-rose-100 text-rose-800'
                        }`}>
                        {wh.failureCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleTestPing(wh.id)}
                            disabled={testingWebhookId === wh.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
                            title="HMAC-SHA256 imzalı anlık PING testi gönder"
                          >
                            <Send className={`w-3.5 h-3.5 ${testingWebhookId === wh.id ? 'animate-spin' : ''}`} />
                            <span>Test</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedWebhookForLogs(wh)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
                          title="Son 50 teslimat günlüğünü incele"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Loglar</span>
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditWebhook(wh)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              title="Düzenle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWebhook(wh.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                              title="Sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Ulusal Entegrasyon Köprüsü (MERNİS / KBS-TAKBİS / e-Belediye) & Kurumsal Yedekleme */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Ulusal Entegrasyon Köprüsü (MERNİS / KBS / e-Belediye / Alo 153)
                </h2>
                <p className="text-xs text-slate-500">
                  KamuNet / KPS Kimlik Paylaşımı, Hazine KBS-MYS, TAKBİS ve e-Belediye servis sağlık testi
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCheckIntegrations}
              disabled={isCheckingIntegrations}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingIntegrations ? 'animate-spin' : ''}`} />
              Bağlantıları Test Et
            </button>
          </div>

          <div className="space-y-2">
            {(integrationResults.length > 0
              ? integrationResults
              : [
                  { code: 'MERNIS_KPS', name: 'NVI MERNİS / KPS Personel TC Doğrulama (KVKK Maskeli)', status: 'SIMULASYON_ADAPTORU', mode: 'SIMULATED', note: 'Canlı erişim için KamuNet VPN + Kurum Sertifikası gerekir', latencyMs: 42 },
                  { code: 'TAKBIS_KBS', name: 'TKGM TAKBİS Tapu & Hazine MYS Muhasebe Köprüsü', status: 'SIMULASYON_ADAPTORU', mode: 'SIMULATED', note: 'Canlı sorgu için kurumsal protokol yetkisi gerekir', latencyMs: 38 },
                  { code: 'EBYS_WEBHOOK', name: 'Gebze Belediyesi EBYS / ERP HMAC-SHA256 Webhook Altyapısı', status: 'AKTIF_YEREL_KOPRU', mode: 'ACTIVE_LOCAL', note: 'Yerel test alıcısı ve harici HTTP(S) webhook abonelikleri etkin', latencyMs: 14 },
                  { code: 'ALO_153_CIMER', name: 'Alo 153 Çözüm Merkezi & CİMER İş Emri Akışı', status: 'AKTIF_DAHILI_MODUL', mode: 'ACTIVE_INTERNAL', note: 'Oracle 23ai CMMS iş emri tablosuna FK ile bağlı', latencyMs: 19 },
                ]
            ).map((it) => {
              const isSim = it.mode === 'SIMULATED' || it.status.includes('SIMULASYON');
              return (
                <div
                  key={it.code}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs gap-2"
                >
                  <div>
                    <div className="font-bold text-slate-800">{it.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {it.code} {it.note ? `• ${it.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-slate-500">{it.latencyMs} ms</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        isSim ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {it.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  KVKK Maskeli Sistem Tanı & Konfigürasyon Paketi (JSON)
                </h2>
                <p className="text-xs text-slate-500">
                  Sistem ayarları, tablo sayımları ve CBS özetlerini indirir. Üretim tam veritabanı yedeği için Oracle RMAN / Data Pump PITR kullanılmalıdır.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-800">Tanı Anlık Görüntüsü & Üretim Süreklilik Notu:</div>
              <div>• Tablo Sayımları, Sistem Parametreleri, CBS & SLA Konfigürasyonu (KVKK Maskeli)</div>
              <div>• <strong>Üretim RPO/RTO Stratejisi:</strong> Lisanslı Oracle SE2/EE üzerinde günlük RMAN Incremental + ArchiveLog (PITR)</div>
              <div>• <strong>Kurumsal Kimlik (SSO):</strong> Belediye Active Directory LDAPS / MFA profili (`LdapSsoConfig`) hazır</div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">Motor: Oracle 23ai Free (Geliştirme/Pilot)</span>
            {user?.role === 'ADMIN' ? (
              <a
                href="/api/system/backup-export"
                download
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                Tanı Anlık Görüntüsünü İndir (.json)
              </a>
            ) : (
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                Yalnızca ADMIN Yetkisi İndirebilir
              </span>
            )}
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

      {/* Webhook Ekleme / Güncelleme Modalı */}
      <Modal
        isOpen={isWebhookModalOpen}
        onClose={() => setIsWebhookModalOpen(false)}
        title={editingWebhook ? 'Webhook Aboneliğini Düzenle' : 'Yeni Webhook Aboneliği Tanımla'}
        subtitle="Dış sistemlere gerçek zamanlı HMAC-SHA256 imzalı JSON olay akışı"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveWebhook} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Hedef Webhook URL <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setWebhookUrl('http://localhost:8080/api/webhooks/mock-receiver')}
                className="text-[11px] font-semibold text-teal-700 hover:text-teal-900 underline"
              >
                Yerel EBYS Test Alıcısını Doldur
              </button>
            </div>
            <input
              type="url"
              required
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="http://localhost:8080/api/webhooks/mock-receiver"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-medium text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            />
          </div>

          {!editingWebhook && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                HMAC-SHA256 Gizli Anahtarı (Secret Key)
              </label>
              <input
                type="text"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="Boş bırakılırsa sistem 256-bit güvenli rastgele anahtar üretir"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono text-slate-700 focus:ring-2 focus:ring-teal-500 outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Dış sistem her gelen istekte <code>X-Gebze-Signature: sha256=...</code> başlığını bu anahtarla doğrulamalıdır.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Abone Olunacak Olaylar <span className="text-rose-600">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
              {[
                { id: 'ASSET_CREATED', label: 'Yeni Demirbaş Girişi (ASSET_CREATED)' },
                { id: 'ASSET_TRANSFERRED', label: 'Konum / Birim Devri (ASSET_TRANSFERRED)' },
                { id: 'DISPOSAL_DECIDED', label: 'Hurda / Terkin Kararı (DISPOSAL_DECIDED)' },
                { id: 'ASSIGNMENT_CREATED', label: 'Zimmet Teslimi (ASSIGNMENT_CREATED)' },
                { id: 'MAINTENANCE_COMPLETED', label: 'Bakım Tamamlama (MAINTENANCE_COMPLETED)' },
              ].map((ev) => (
                <label
                  key={ev.id}
                  className="flex items-center gap-2 p-1.5 rounded-lg text-xs cursor-pointer select-none hover:bg-slate-100"
                >
                  <input
                    type="checkbox"
                    checked={webhookEvents.includes(ev.id)}
                    onChange={() => handleToggleEvent(ev.id)}
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300"
                  />
                  <span className="font-medium text-slate-700">{ev.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Entegrasyon Açıklaması
            </label>
            <input
              type="text"
              value={webhookDesc}
              onChange={(e) => setWebhookDesc(e.target.value)}
              placeholder="Örn: Gebze Belediyesi EBYS Evrak Zimmetleme Servisi"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-teal-500 outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="wh-active"
              checked={isWebhookActive}
              onChange={(e) => setIsWebhookActive(e.target.checked)}
              className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300"
            />
            <label htmlFor="wh-active" className="text-xs font-bold text-slate-700 cursor-pointer">
              Webhook Aboneliği Aktif (Olay bildirimlerini anında ilet)
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsWebhookModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-200"
            >
              İptal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs"
            >
              <Check className="w-4 h-4" />
              {editingWebhook ? 'Değişiklikleri Kaydet' : 'Webhook Kaydet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Webhook Teslimat Günlüğü Modalı */}
      <Modal
        isOpen={selectedWebhookForLogs != null}
        onClose={() => setSelectedWebhookForLogs(null)}
        title="Webhook Teslimat Günlüğü"
        subtitle={selectedWebhookForLogs ? `Hedef: ${selectedWebhookForLogs.targetUrl}` : ''}
        maxWidth="4xl"
      >
        <div className="space-y-4">
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
            <span>Son 50 HTTP POST teslimat girişimi gösterilmektedir.</span>
            <span className="font-mono text-[11px] font-bold text-teal-700">
              Abonelik ID: #{selectedWebhookForLogs?.id}
            </span>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase border-b border-slate-200 sticky top-0">
                <tr>
                  <th scope="col" className="px-3 py-2">Zaman</th>
                  <th scope="col" className="px-3 py-2">Olay Tipi</th>
                  <th scope="col" className="px-3 py-2 text-center">HTTP Durumu</th>
                  <th scope="col" className="px-3 py-2 text-right">Gecikme</th>
                  <th scope="col" className="px-3 py-2">Hedef Yanıtı / Hata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {isLogsLoading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-sans">
                      Teslimat günlükleri yükleniyor...
                    </td>
                  </tr>
                ) : deliveryLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-sans">
                      Bu webhook için henüz tetiklenen teslimat günlüğü bulunmuyor.
                    </td>
                  </tr>
                ) : (
                  deliveryLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-slate-500 text-[11px] whitespace-nowrap">
                        {log.attemptTime}
                      </td>
                      <td className="px-3 py-2">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200 font-sans">
                          {log.eventType}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${log.isSuccess ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                          HTTP {log.responseStatus || 500}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600 font-sans">
                        {log.durationMs != null ? `${log.durationMs} ms` : '-'}
                      </td>
                      <td className="px-3 py-2 text-[11px] text-slate-700 max-w-xs truncate" title={log.responseBody || ''}>
                        {log.responseBody || '(Yanıt gövdesi boş)'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedWebhookForLogs(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Kapat
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
