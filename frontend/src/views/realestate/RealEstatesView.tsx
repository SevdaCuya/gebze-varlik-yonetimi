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
  MapPin,
  DollarSign,
  Edit2,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { realEstateService } from '../../services/realEstateService';
import { RealEstate, RealEstateRequest } from '../../types/realEstate';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { Modal } from '../../components/common/Modal';

export const RealEstatesView: React.FC = () => {
  const { canWrite, canDelete } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [propertyType, setPropertyType] = useState('Tümü');
  const [isLeasedFilter, setIsLeasedFilter] = useState<'ALL' | '1' | '0'>('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RealEstate | null>(null);
  const [viewDetailItem, setViewDetailItem] = useState<RealEstate | null>(null);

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
    rentIncreaseRate: 50,
    ecrimisilStatus: '',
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
        size: 50,
      }),
  });

  const items = data?.items || [];

  // Summary Metrics
  const totalCount = items.length;
  const leasedCount = items.filter((r) => r.isLeased === 1).length;
  const totalArea = items.reduce((acc, curr) => acc + (Number(curr.areaSqm) || 0), 0);
  const totalAnnualRent = items.reduce((acc, curr) => acc + (Number(curr.annualRentAmount) || 0), 0);

  const saveMutation = useMutation({
    mutationFn: (req: RealEstateRequest) => {
      if (editingItem) {
        return realEstateService.update(editingItem.id, req);
      }
      return realEstateService.create(req);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['real-estates'] });
      showToast(editingItem ? 'Taşınmaz kaydı güncellendi.' : 'Yeni taşınmaz başarıyla kaydedildi.', 'success');
      setIsModalOpen(false);
      setEditingItem(null);
    },
    onError: (err: any) => {
      showToast(err?.message || 'İşlem başarısız oldu.', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => realEstateService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['real-estates'] });
      showToast('Taşınmaz kaydı arşivlendi / silindi.', 'success');
    },
    onError: (err: any) => {
      showToast(err?.message || 'Silme işlemi başarısız oldu.', 'error');
    },
  });

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      code: `GBZ-TMZ-${Date.now().toString().slice(-4)}`,
      name: '',
      propertyType: 'ARSA',
      neighborhood: 'Sultan Orhan Mahallesi',
      blockNumber: '',
      parcelNumber: '',
      areaSqm: 150,
      zoningStatus: 'Ticaret ve Konut Alanı',
      ownershipStatus: 'BELEDIYE_MULKIYETI',
      deedVolumePage: '',
      allocationUnit: 'Destek Hizmetleri Müdürlüğü',
      allocationDate: new Date().toISOString().slice(0, 10),
      isLeased: 0,
      tenantName: '',
      leaseContractNo: '',
      leaseStartDate: '',
      leaseEndDate: '',
      monthlyRentAmount: 0,
      annualRentAmount: 0,
      rentIncreaseRate: 50,
      ecrimisilStatus: '',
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
      ecrimisilStatus: item.ecrimisilStatus || '',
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

  return (
    <div className="space-y-6">
      {/* Üst Başlık & Eylemler */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#111c33] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 rounded-xl border border-emerald-200/60">
              <Landmark className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Taşınmaz Mal Yönetimi
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tapu, Ada/Parsel Kadastro Kayıtları, 2886 İhale Kapsamında Kiralamalar, Tahsis ve Ecrimisil Takibi
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
            title="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              Yeni Taşınmaz Kaydı
            </button>
          )}
        </div>
      </div>

      {/* 4 Özet KPI Kartı */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Kayıtlı Taşınmaz</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalCount}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Toplam Parsel/Birim</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
            <Building className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">2886 Kapsamında Kirada</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">{leasedCount}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">İhale Sözleşmeli Kiracı</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Toplam Alan (m²)</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalArea.toLocaleString('tr-TR')} m²</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Kayıtlı Parsel Yüzölçümü</p>
          </div>
          <div className="p-3 bg-purple-50 text-purple-700 rounded-xl">
            <MapPin className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Yıllık 2886 Kira Geliri</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{formatCurrency(totalAnnualRent)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Kira ve Ecrimisil Tahakkuku</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-700 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Arama & Filtreleme Çubuğu */}
      <div className="p-4 bg-white dark:bg-[#111c33] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
              onChange={(e) => setIsLeasedFilter(e.target.value as any)}
              className="bg-transparent font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden"
            >
              <option value="ALL">Tümü</option>
              <option value="1">2886 Kirada</option>
              <option value="0">Tahsisli / Hizmette</option>
            </select>
          </div>
        </div>
      </div>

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
                  <th className="py-3 px-4">İmar & Mülkiyet</th>
                  <th className="py-3 px-4">Kira / Tahsis Durumu</th>
                  <th className="py-3 px-4 text-right">Tahmini Değer</th>
                  <th className="py-3 px-4 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {items.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                      <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {r.code}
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
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            2886 Kirada: {r.tenantName || 'Kiracı'}
                          </span>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                            Yıllık: {formatCurrency(r.annualRentAmount || 0)}
                          </div>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Kayıt & Düzenleme Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Taşınmaz Kaydını Düzenle' : 'Yeni Belediye Taşınmazı Ekle'}
        subtitle="Kadastro Ada/Parsel, İmar Durumu ve 2886 Kiralama Bilgileri"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Taşınmaz Kodu
              </label>
              <input
                type="text"
                value={formData.code || ''}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Taşınmaz Cinsi *
              </label>
              <select
                value={formData.propertyType}
                onChange={(e) => setFormData({ ...formData, propertyType: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              >
                <option value="ARSA">Arsa</option>
                <option value="BINA">Bina / İdari Hizmet Binası</option>
                <option value="DUKKAN">Dükkan / Ticari İşyeri</option>
                <option value="TESIS">Sosyal / Kültürel Tesis</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Taşınmaz Adı / Tanımı *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Örn: Sultan Orhan Mah. 12 Nolu Belediye Dükkanı"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
            />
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
                placeholder="Örn: 1420"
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
                placeholder="Örn: 1"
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
                step="0.01"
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
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl space-y-2">
              <div className="font-bold text-slate-800 dark:text-slate-200">Kullanım & Tahsis / Kira</div>
              {viewDetailItem.isLeased === 1 ? (
                <div className="space-y-1">
                  <div className="text-amber-800 dark:text-amber-300 font-semibold">2886 İhale Kapsamında Kirada</div>
                  <div>Kiracı: <span className="font-semibold">{viewDetailItem.tenantName}</span></div>
                  <div>Sözleşme No: <span className="font-mono">{viewDetailItem.leaseContractNo}</span></div>
                  <div>Yıllık Kira Bedeli: <span className="font-mono font-bold text-emerald-600">{formatCurrency(viewDetailItem.annualRentAmount || 0)}</span></div>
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
