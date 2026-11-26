import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building,
  Landmark,
  Plus,
  Search,
  Filter,
  RefreshCw,
  FileText,
  DollarSign,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  TrendingUp,
  Clock,
} from 'lucide-react';
import { realEstateService } from '../../services/realEstateService';
import { RealEstate, RealEstateRequest } from '../../types/realEstate';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Modal } from '../../components/common/Modal';

const CADASTRE_STATUS_MAP: Record<string, { label: string; badgeClass: string; desc: string }> = {
  DOGRULANMADI: {
    label: 'TAKBİS: Doğrulanmadı (Manuel)',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    desc: 'Tapu ve Kadastro Bilgi Sistemi (TAKBİS) canlı web servis protokolü beklenmektedir (taslak/simülasyon modu); tapu bilgileri manuel girilmiştir.',
  },
  TAKBIS_BEKLIYOR: {
    label: 'TAKBİS: Simülasyon / Protokol Bekliyor',
    badgeClass: 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    desc: 'TAKBİS sorgu adaptörü taslak/simülasyon modundadır; kurumsal TKGM protokolü ile canlı doğrulama beklenmektedir.',
  },
  DOGRULANDI: {
    label: 'TAKBİS: Doğrulandı',
    badgeClass: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    desc: 'TKGM TAKBİS tapu kütüğü ile çevrimiçi doğrulanmıştır.',
  },
};

const formatCadastreStatus = (status?: string) => {
  const normalized = (status || 'DOGRULANMADI').toUpperCase().split(' ')[0].replace(/[^A-Z_]/g, '');
  return CADASTRE_STATUS_MAP[normalized] || CADASTRE_STATUS_MAP.DOGRULANMADI;
};

export const RealEstatesView: React.FC = () => {
  const { canWrite, canDelete } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [propertyType, setPropertyType] = useState('Tümü');
  const [isLeasedFilter, setIsLeasedFilter] = useState<'ALL' | '1' | '0'>('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRentModalOpen, setIsRentModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RealEstate | null>(null);
  const [viewDetailItem, setViewDetailItem] = useState<RealEstate | null>(null);

  const { data: rentSchedules = [], isLoading: rentLoading } = useQuery({
    queryKey: ['real-estate-rent-schedules'],
    queryFn: () => realEstateService.getRentSchedules(),
    enabled: isRentModalOpen,
  });

  const collectRentMutation = useMutation({
    mutationFn: ({ scheduleId, amount, receiptNo }: { scheduleId: number; amount?: number; receiptNo?: string }) =>
      realEstateService.collectRentSchedule(scheduleId, { amount, receiptNo }),
    onSuccess: () => {
      showToast('Kira tahakkuk tahsilatı işlendi (Gelirler / Muhasebe mutabakatı).', 'success');
      queryClient.invalidateQueries({ queryKey: ['real-estate-rent-schedules'] });
    },
    onError: (err: Error) => {
      showToast(err?.message || 'Kira tahsilatı kaydedilemedi.', 'error');
    },
  });

  // Form State
  const [formData, setFormData] = useState<RealEstateRequest>({
    code: '',
    name: '',
    propertyType: 'ARSA',
    neighborhood: 'Sultan Orhan Mahallesi',
    blockNumber: '',
    parcelNumber: '',
    areaSqm: 100,
    zoningStatus: 'Ticari ve Hizmet Alanı',
    ownershipStatus: 'BELEDIYE_MULKIYETI',
    deedVolumePage: '',
    allocationUnit: '',
    allocationDate: '',
    isLeased: 0,
    tenantName: '',
    leaseContractNo: '',
    leaseStartDate: '',
    leaseEndDate: '',
    monthlyRentAmount: 0,
    annualRentAmount: 0,
    rentIncreaseRate: 0,
    cpiIncreaseRate: undefined,
    ecrimisilStatus: '',
    lastEcrimisilAmount: 0,
    lastEcrimisilDate: '',
    documentFileUrl: '',
    cadastreStatus: 'DOGRULANMADI',
    estimatedValue: 1000000,
    notes: '',
  });

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['real-estates', q, propertyType, isLeasedFilter],
    queryFn: () =>
      realEstateService.getAll({
        q,
        propertyType,
        isLeased: isLeasedFilter === 'ALL' ? undefined : Number(isLeasedFilter),
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (req: RealEstateRequest) => {
      if (editingItem) {
        return realEstateService.update(editingItem.id, req);
      }
      return realEstateService.create(req);
    },
    onSuccess: () => {
      showToast(
        editingItem ? 'Taşınmaz kaydı başarıyla güncellendi.' : 'Yeni taşınmaz sisteme kaydedildi.',
        'success'
      );
      setIsModalOpen(false);
      setEditingItem(null);
      queryClient.invalidateQueries({ queryKey: ['real-estates'] });
    },
    onError: (err: Error) => {
      showToast(err.message || 'İşlem sırasında bir hata oluştu.', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => realEstateService.delete(id),
    onSuccess: () => {
      showToast('Taşınmaz kaydı başarıyla silindi (pasife alındı).', 'success');
      queryClient.invalidateQueries({ queryKey: ['real-estates'] });
    },
    onError: (err: Error) => {
      showToast(err.message || 'Silme işlemi gerçekleştirilemedi.', 'error');
    },
  });

  const items = data?.items || [];
  const totalCount = items.length;
  const leasedCount = items.filter((x) => x.isLeased === 1).length;
  const allocatedCount = items.filter((x) => x.isLeased === 0).length;
  const totalValue = items.reduce((sum, x) => sum + (x.estimatedValue || 0), 0);
  const totalAnnualRent = items
    .filter((x) => x.isLeased === 1)
    .reduce((sum, x) => sum + (x.annualRentAmount || 0), 0);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      code: '',
      name: '',
      propertyType: 'ARSA',
      neighborhood: 'Sultan Orhan Mahallesi',
      blockNumber: '',
      parcelNumber: '',
      areaSqm: 250,
      zoningStatus: 'Ticaret ve Konut',
      ownershipStatus: 'BELEDIYE_MULKIYETI',
      deedVolumePage: '',
      allocationUnit: 'Park ve Bahçeler Müdürlüğü',
      allocationDate: new Date().toISOString().split('T')[0],
      isLeased: 0,
      tenantName: '',
      leaseContractNo: '',
      leaseStartDate: '',
      leaseEndDate: '',
      monthlyRentAmount: 0,
      annualRentAmount: 0,
      rentIncreaseRate: 0,
      cpiIncreaseRate: undefined,
      ecrimisilStatus: '',
      lastEcrimisilAmount: 0,
      lastEcrimisilDate: '',
      documentFileUrl: '',
      cadastreStatus: 'DOGRULANMADI',
      estimatedValue: 2500000,
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: RealEstate) => {
    setEditingItem(item);
    setFormData({
      code: item.code,
      name: item.name,
      propertyType: item.propertyType,
      neighborhood: item.neighborhood,
      blockNumber: item.blockNumber,
      parcelNumber: item.parcelNumber,
      areaSqm: item.areaSqm,
      zoningStatus: item.zoningStatus || '',
      ownershipStatus: item.ownershipStatus,
      deedVolumePage: item.deedVolumePage || '',
      allocationUnit: item.allocationUnit || '',
      allocationDate: item.allocationDate || '',
      isLeased: item.isLeased,
      tenantName: item.tenantName || '',
      leaseContractNo: item.leaseContractNo || '',
      leaseStartDate: item.leaseStartDate || '',
      leaseEndDate: item.leaseEndDate || '',
      monthlyRentAmount: item.monthlyRentAmount || 0,
      annualRentAmount: item.annualRentAmount || 0,
      rentIncreaseRate: item.rentIncreaseRate || 0,
      cpiIncreaseRate: item.cpiIncreaseRate,
      ecrimisilStatus: item.ecrimisilStatus || '',
      lastEcrimisilAmount: item.lastEcrimisilAmount || 0,
      lastEcrimisilDate: item.lastEcrimisilDate || '',
      documentFileUrl: item.documentFileUrl || '',
      cadastreStatus: item.cadastreStatus || 'DOGRULANMADI',
      estimatedValue: item.estimatedValue || 0,
      notes: item.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Lütfen taşınmaz adını giriniz.', 'error');
      return;
    }
    if (!formData.blockNumber || !formData.parcelNumber) {
      showToast('Ada ve Parsel numaraları zorunludur.', 'error');
      return;
    }
    saveMutation.mutate(formData);
  };

  const getLeaseCountdown = (leaseEndDate?: string) => {
    if (!leaseEndDate) return null;
    const end = new Date(leaseEndDate).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        text: `Kira Süresi Doldu (${Math.abs(diffDays)} gün önce)`,
        className: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
        urgent: true,
      };
    }
    if (diffDays <= 60) {
      return {
        text: `Kira Bitişine ${diffDays} Gün (2886 İhale / Yenileme)`,
        className: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
        urgent: true,
      };
    }
    return {
      text: `${diffDays} gün kaldı`,
      className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300',
      urgent: false,
    };
  };

  return (
    <div className="space-y-6">
      {/* Üst Bilgilendirme ve Başlık */}
      <div className="bg-white dark:bg-[#111c33] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Taşınmaz Yönetimi & Kadastro Envanteri
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              5393 / 2886 Uyumlu
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tapu, Ada/Parsel Kadastro Kayıtları, 2886 İhale Kapsamında Kiralamalar, Tahsis ve Ecrimisil Takibi
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="p-2 text-slate-600 hover:text-slate-900 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 transition-colors"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsRentModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-colors"
          >
            <DollarSign className="w-4 h-4" />
            <span>Kira Tahakkuk & Tahsilat</span>
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs hover:shadow-md transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni Taşınmaz Ekle</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Özet Kart */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111c33] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Toplam Taşınmaz</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-100">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {totalCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Arsa, Bina ve Tesisler</p>
        </div>

        <div className="bg-white dark:bg-[#111c33] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">2886 İle Kirada</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-100">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {leasedCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Yıllık Kira: {formatCurrency(totalAnnualRent)}</p>
        </div>

        <div className="bg-white dark:bg-[#111c33] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Hizmette / Tahsisli</span>
            <div className="p-2 rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/40 dark:text-teal-400 border border-teal-100">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2 font-mono">
            {allocatedCount}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Belediye Birimlerine Tahsisli</p>
        </div>

        <div className="bg-white dark:bg-[#111c33] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Toplam Değer</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100">
              <Landmark className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-2 font-mono truncate">
            {formatCurrency(totalValue)}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Kayıtlı Taşınmaz Defter Değeri</p>
        </div>
      </div>

      {/* Arama ve Filtreleme */}
      <div className="bg-white dark:bg-[#111c33] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Taşınmaz adı, kod, mahalle, ada/parsel veya kiracı ara..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-500">Cins:</span>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="bg-transparent font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
            >
              <option value="Tümü">Tümü</option>
              <option value="ARSA">Arsa</option>
              <option value="BINA">Bina / Hizmet Yapısı</option>
              <option value="DUKKAN">Dükkan / İşyeri</option>
              <option value="TESIS">Sosyal Tesis</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-500">Kira Durumu:</span>
            <select
              value={isLeasedFilter}
              onChange={(e) => setIsLeasedFilter(e.target.value as 'ALL' | '1' | '0')}
              className="bg-transparent font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
            >
              <option value="ALL">Tümü</option>
              <option value="1">2886 Kirada</option>
              <option value="0">Tahsisli / Hizmette</option>
            </select>
          </div>
        </div>
      </div>

      <Modal
        isOpen={isRentModalOpen}
        onClose={() => setIsRentModalOpen(false)}
        title="2886 Kira Tahakkuk & Tahsilat Takvimi"
        subtitle="Gelirler Müdürlüğü tahakkuk/tahsilat mutabakatı ve gecikme zammı izleme"
        maxWidth="4xl"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            <strong>Entegrasyon Notu:</strong> Gelirler sistemi ile canlı webhook/API senkronizasyonu kurulana kadar tahakkuk ve tahsilat hareketleri bu ekrandan manuel veya toplu makbuz referansı ile işlenir.
          </div>
          {rentLoading ? (
            <div className="p-8 text-center text-slate-400 text-xs">Kira tahakkuk takvimi yükleniyor...</div>
          ) : rentSchedules.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">Kayıtlı kira tahakkuk dönemi bulunamadı.</div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                    <th className="py-2.5 px-3">Taşınmaz & Kiracı</th>
                    <th className="py-2.5 px-3">Dönem / Vade</th>
                    <th className="py-2.5 px-3 text-right">Tahakkuk</th>
                    <th className="py-2.5 px-3 text-right">Gecikme</th>
                    <th className="py-2.5 px-3 text-right">Tahsil Edilen</th>
                    <th className="py-2.5 px-3">Durum & Makbuz</th>
                    {canWrite && <th className="py-2.5 px-3 text-right">İşlem</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rentSchedules.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">{s.realEstateName}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.realEstateCode} · {s.tenantName || 'Kiracı belirtilmedi'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-700 dark:text-slate-200">{s.periodLabel}</div>
                        <div className="text-[11px] text-slate-400">Vade: {s.dueDate}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatCurrency(s.accruedAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                        {formatCurrency(s.lateFeeAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(s.collectedAmount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            s.status === 'TAHSIL_EDILDI'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : s.status === 'GECIKMEDE'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                              : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          {s.status}
                        </span>
                        {s.receiptNo && <div className="text-[10px] text-slate-400 mt-0.5 font-mono">{s.receiptNo}</div>}
                      </td>
                      {canWrite && (
                        <td className="py-2.5 px-3 text-right">
                          {s.status !== 'TAHSIL_EDILDI' ? (
                            <button
                              type="button"
                              disabled={collectRentMutation.isPending}
                              onClick={() =>
                                collectRentMutation.mutate({
                                  scheduleId: s.id,
                                  amount: s.accruedAmount + s.lateFeeAmount,
                                })
                              }
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold transition-colors"
                            >
                              Tahsil Et
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Tamamlandı</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* Taşınmazlar Listesi Tablosu */}
      <div className="bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400">Taşınmaz kayıtları yükleniyor...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Landmark className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700 dark:text-slate-200">Kayıtlı taşınmaz bulunamadı.</p>
            <p className="text-xs text-slate-400 mt-1">Filtre kriterlerinizi değiştirebilir veya yeni kayıt ekleyebilirsiniz.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-slate-500 font-semibold">
                  <th className="py-3 px-4">Kod & Taşınmaz Adı</th>
                  <th className="py-3 px-4">Mahalle / Ada / Parsel</th>
                  <th className="py-3 px-4">Cins & Yüzölçümü</th>
                  <th className="py-3 px-4">İmar & Kadastro Doğrulama</th>
                  <th className="py-3 px-4">Kira / Tahsis & Süre</th>
                  <th className="py-3 px-4 text-right">Tahmini Değer</th>
                  <th className="py-3 px-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {items.map((r) => {
                  const countdown = r.isLeased === 1 ? getLeaseCountdown(r.leaseEndDate) : null;
                  const cpiRate = r.cpiIncreaseRate;
                  const nextPeriodRent = cpiRate ? (r.annualRentAmount || 0) * (1 + cpiRate / 100) : null;
                  const cadInfo = formatCadastreStatus(r.cadastreStatus);

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                        <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {r.code}
                        </div>
                        {/* TAKBİS Doğrulama Rozeti */}
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span
                            title={cadInfo.desc}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${cadInfo.badgeClass}`}
                          >
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            {cadInfo.label}
                          </span>
                          <a
                            href={`https://parselsorgu.tkgm.gov.tr/`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[10px] text-teal-600 hover:text-teal-800 dark:text-teal-400 font-medium hover:underline"
                            title="TKGM Parsel Sorgulama Portalı"
                          >
                            <span>Kadastro Sorgu</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{r.neighborhood}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          Ada: <span className="font-bold text-slate-700 dark:text-slate-300">{r.blockNumber}</span> / Parsel: <span className="font-bold text-slate-700 dark:text-slate-300">{r.parcelNumber}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {r.propertyType}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-1 font-mono">
                          {Number(r.areaSqm).toLocaleString('tr-TR')} m²
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[11px] text-slate-700 dark:text-slate-300">{r.zoningStatus || 'Belirtilmemiş'}</div>
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                          {r.ownershipStatus}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {r.isLeased === 1 ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              2886 Kirada: {r.tenantName || 'Kiracı'}
                            </span>
                            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                              Yıllık: {formatCurrency(r.annualRentAmount || 0)}
                            </div>
                            {/* Kira Süresi Geri Sayım Rozeti */}
                            {countdown && (
                              <div className="flex items-center gap-1">
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${countdown.className}`}>
                                  <Clock className="w-2.5 h-2.5" />
                                  {countdown.text}
                                </span>
                              </div>
                            )}
                            {/* Sözleşme Kira Artış Oranı ve Gelecek Dönem */}
                            {cpiRate ? (
                              <div className="text-[10px] text-slate-500 flex items-center gap-1" title="2886 sayılı Kanun ve kira sözleşmesi artış şartı; kesin artış Mali Hizmetler ve Hukuk İşleri onayına tabidir.">
                                <TrendingUp className="w-3 h-3 text-teal-600" />
                                <span>Sözleşme Artışı: %{cpiRate}</span>
                                {nextPeriodRent && (
                                  <span className="text-teal-700 dark:text-teal-400 font-semibold">
                                    (~{formatCurrency(nextPeriodRent)})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="text-[10px] text-slate-500 flex items-center gap-1" title="Sözleşmede belirlenen ÜFE/TÜFE endeksi esas alınır.">
                                <TrendingUp className="w-3 h-3 text-slate-400" />
                                <span>Artış: Sözleşme Esaslı (TÜFE/Yİ-ÜFE)</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                              Tahsisli: {r.allocationUnit || 'Belediye Hizmetinde'}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(r.estimatedValue || 0)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewDetailItem(r)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            title="Detay Görüntüle"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(r)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                              title="Düzenle"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`${r.name} taşınmaz kaydını silmek (arşivlemek) istediğinizden emin misiniz?`)) {
                                  deleteMutation.mutate(r.id);
                                }
                              }}
                              className="p-1.5 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                              title="Sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kayıt & Düzenleme Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Taşınmaz Kaydını Düzenle' : 'Yeni Taşınmaz Kaydı Aç'}
        subtitle="5393 ve 2886 Sayılı Kanun Kapsamında Taşınmaz Girişi"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Taşınmaz Adı / Tanımı *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Örn: Sultan Orhan Hizmet Binası Parseli"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Taşınmaz Cinsi
              </label>
              <select
                value={formData.propertyType}
                onChange={(e) => setFormData({ ...formData, propertyType: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              >
                <option value="ARSA">Arsa</option>
                <option value="BINA">Bina / Hizmet Yapısı</option>
                <option value="DUKKAN">Dükkan / İşyeri</option>
                <option value="TESIS">Sosyal Tesis</option>
                <option value="TARLA">Tarla / Arazi</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mahalle *
              </label>
              <input
                type="text"
                required
                value={formData.neighborhood}
                onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                placeholder="Örn: Sultan Orhan"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ada No *
              </label>
              <input
                type="text"
                required
                value={formData.blockNumber}
                onChange={(e) => setFormData({ ...formData, blockNumber: e.target.value })}
                placeholder="Örn: 104"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Parsel No *
              </label>
              <input
                type="text"
                required
                value={formData.parcelNumber}
                onChange={(e) => setFormData({ ...formData, parcelNumber: e.target.value })}
                placeholder="Örn: 12"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Yüzölçümü (m²) *
              </label>
              <input
                type="number"
                required
                value={formData.areaSqm}
                onChange={(e) => setFormData({ ...formData, areaSqm: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                İmar Durumu
              </label>
              <input
                type="text"
                value={formData.zoningStatus || ''}
                onChange={(e) => setFormData({ ...formData, zoningStatus: e.target.value })}
                placeholder="Örn: Ticaret / Konut"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tahmini Değer (TL)
              </label>
              <input
                type="number"
                value={formData.estimatedValue || 0}
                onChange={(e) => setFormData({ ...formData, estimatedValue: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          {/* 2886 Sayılı Kanun Kiralama Bölümü */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                2886 Sayılı Devlet İhale Kanunu Kapsamında Kirada mı?
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isLeased === 1}
                  onChange={(e) => setFormData({ ...formData, isLeased: e.target.checked ? 1 : 0 })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {formData.isLeased === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Kiracı Adı / Unvanı
                  </label>
                  <input
                    type="text"
                    value={formData.tenantName || ''}
                    onChange={(e) => setFormData({ ...formData, tenantName: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    İhale / Sözleşme No
                  </label>
                  <input
                    type="text"
                    value={formData.leaseContractNo || ''}
                    onChange={(e) => setFormData({ ...formData, leaseContractNo: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Aylık Kira Bedeli (TL)
                  </label>
                  <input
                    type="number"
                    value={formData.monthlyRentAmount || 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFormData({ ...formData, monthlyRentAmount: val, annualRentAmount: val * 12 });
                    }}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Yıllık Toplam Kira (TL)
                  </label>
                  <input
                    type="number"
                    value={formData.annualRentAmount || 0}
                    onChange={(e) => setFormData({ ...formData, annualRentAmount: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Kira Başlangıç Tarihi
                  </label>
                  <input
                    type="date"
                    value={formData.leaseStartDate || ''}
                    onChange={(e) => setFormData({ ...formData, leaseStartDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Kira Bitiş Tarihi
                  </label>
                  <input
                    type="date"
                    value={formData.leaseEndDate || ''}
                    onChange={(e) => setFormData({ ...formData, leaseEndDate: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Sözleşme Artış Oranı (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Sözleşme oranı veya boş bırakın"
                    value={formData.cpiIncreaseRate !== undefined ? formData.cpiIncreaseRate : ''}
                    onChange={(e) => setFormData({ ...formData, cpiIncreaseRate: e.target.value === '' ? undefined : Number(e.target.value) })}
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">2886 kapsamında sözleşme endeksi uygulanır; kesin onay Mali Hizmetler/Hukuk birimine tabidir.</p>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Tapu / Sözleşme Evrak URL
                  </label>
                  <input
                    type="text"
                    value={formData.documentFileUrl || ''}
                    onChange={(e) => setFormData({ ...formData, documentFileUrl: e.target.value })}
                    placeholder="/api/documents/..."
                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
            >
              {saveMutation.isPending ? 'Kaydediliyor...' : editingItem ? 'Güncelle' : 'Kaydet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detay Modal */}
      {viewDetailItem && (
        <Modal
          isOpen={Boolean(viewDetailItem)}
          onClose={() => setViewDetailItem(null)}
          title={`Taşınmaz Detayı: ${viewDetailItem.name}`}
          subtitle={`${viewDetailItem.code} — Tapu ve Kadastro Kaydı`}
          maxWidth="lg"
        >
          <div className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
              <div>
                <span className="text-slate-400 block">Mahalle:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{viewDetailItem.neighborhood}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Ada / Parsel:</span>
                <span className="font-semibold font-mono text-slate-900 dark:text-white">
                  {viewDetailItem.blockNumber} / {viewDetailItem.parcelNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Yüzölçümü:</span>
                <span className="font-semibold font-mono text-slate-900 dark:text-white">
                  {Number(viewDetailItem.areaSqm).toLocaleString('tr-TR')} m²
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">İmar Durumu:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{viewDetailItem.zoningStatus || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">TAKBİS Durumu:</span>
                <span className="font-semibold text-amber-600">
                  {formatCadastreStatus(viewDetailItem.cadastreStatus).label}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">TKGM Kadastro:</span>
                <a
                  href="https://parselsorgu.tkgm.gov.tr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-teal-600 inline-flex items-center gap-1 hover:underline"
                >
                  Harita / Parsel Sorgula <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">Kullanım & Tahsis / Kira</div>
              {viewDetailItem.isLeased === 1 ? (
                <div className="space-y-1">
                  <div className="text-amber-800 dark:text-amber-300 font-semibold">2886 İhale Kapsamında Kirada</div>
                  <div>Kiracı: <span className="font-semibold">{viewDetailItem.tenantName}</span></div>
                  <div>Sözleşme No: <span className="font-mono">{viewDetailItem.leaseContractNo}</span></div>
                  <div>Yıllık Kira Bedeli: <span className="font-mono font-bold text-emerald-600">{formatCurrency(viewDetailItem.annualRentAmount || 0)}</span></div>
                  <div>Sözleşme Artış Oranı: <span className="font-mono font-semibold">{viewDetailItem.cpiIncreaseRate ? `%${viewDetailItem.cpiIncreaseRate}` : 'Sözleşme Esaslı (TÜFE/Yİ-ÜFE)'}</span></div>
                  {viewDetailItem.cpiIncreaseRate && (
                    <div>Tahmini Gelecek Dönem: <span className="font-mono font-bold text-teal-600">{formatCurrency((viewDetailItem.annualRentAmount || 0) * (1 + viewDetailItem.cpiIncreaseRate / 100))}</span></div>
                  )}
                  {viewDetailItem.leaseEndDate && (
                    <div>Kira Bitiş Tarihi: <span className="font-mono">{viewDetailItem.leaseEndDate}</span></div>
                  )}
                </div>
              ) : (
                <div>
                  Tahsisli Birim: <span className="font-semibold">{viewDetailItem.allocationUnit || 'Belediye Ana Hizmeti'}</span>
                </div>
              )}
            </div>

            {viewDetailItem.notes && (
              <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
                <span className="text-slate-400 block mb-1">Açıklama & Notlar:</span>
                <p className="text-slate-700 dark:text-slate-300">{viewDetailItem.notes}</p>
              </div>
            )}

            <div className="text-right pt-2">
              <button
                type="button"
                onClick={() => setViewDetailItem(null)}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 rounded-xl font-bold"
              >
                Kapat
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default RealEstatesView;
