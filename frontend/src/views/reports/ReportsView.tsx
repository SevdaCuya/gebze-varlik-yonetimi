import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Printer,
  Download,
  Coins,
  TrendingDown,
  FileSpreadsheet,
  Trash2,
  Building,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  Bookmark,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  reportService,
  SavedReportView,
  CustomReportResult,
} from '../../services/reportService';
import { hierarchyService } from '../../services/hierarchyService';
import { enterpriseService } from '../../services/enterpriseService';
import { useToast } from '../../hooks/useToast';
import { StatCard } from '../../components/common/StatCard';
import { Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { SearchInput } from '../../components/common/SearchInput';
import { Modal } from '../../components/common/Modal';
import { formatCurrency } from '../../components/common/formatters';
import {
  DepreciationReportItem,
  Form13ReportItem,
  DisposalReportItem,
} from '../../types/report';
import { Department } from '../../types/hierarchy';

type ActiveTab = 'depreciation' | 'form13' | 'disposal' | 'dataQuality' | 'custom';

const DATA_QUALITY_ISSUE_LABELS: Record<string, string> = {
  EKSIK_SERI_NO: 'Seri No Eksik',
  ZIMMETSIZ_AKTIF: 'Zimmetsiz Aktif',
  SIFIR_DEGER: 'Sıfır Bedel',
};

const AVAILABLE_COLUMNS: { id: string; label: string; group: string }[] = [
  { id: 'code', label: 'Varlık Kodu', group: 'Temel Bilgiler' },
  { id: 'barcode', label: 'Barkod / QR', group: 'Temel Bilgiler' },
  { id: 'name', label: 'Demirbaş Adı', group: 'Temel Bilgiler' },
  { id: 'category', label: 'Kategori', group: 'Temel Bilgiler' },
  { id: 'status', label: 'Durum', group: 'Temel Bilgiler' },
  { id: 'department', label: 'Müdürlük', group: 'Lokasyon & Zimmet' },
  { id: 'building', label: 'Hizmet Binası', group: 'Lokasyon & Zimmet' },
  { id: 'room', label: 'Oda', group: 'Lokasyon & Zimmet' },
  { id: 'location', label: 'Konum Tarifi', group: 'Lokasyon & Zimmet' },
  { id: 'assignee', label: 'Zimmetli Personel', group: 'Lokasyon & Zimmet' },
  { id: 'cost', label: 'Satın Alma Bedeli (TL)', group: 'Maliyet & Değerleme' },
  { id: 'netBookValue', label: 'Net Defter Değeri (TL)', group: 'Maliyet & Değerleme' },
  { id: 'usefulLife', label: 'Faydalı Ömür (Yıl)', group: 'Maliyet & Değerleme' },
  { id: 'purchaseDate', label: 'Edinim Tarihi', group: 'Maliyet & Değerleme' },
  { id: 'warrantyEnd', label: 'Garanti Bitiş', group: 'Maliyet & Değerleme' },
  { id: 'serialNumber', label: 'Seri Numarası', group: 'Teknik Bilgiler' },
  { id: 'brand', label: 'Marka & Model', group: 'Teknik Bilgiler' },
];

export const ReportsView: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>('depreciation');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');

  // 1. Müdürlükler listesi
  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
  });

  // 2. Amortisman Raporu
  const { data: depReport = [], isLoading: isDepLoading } = useQuery<DepreciationReportItem[]>({
    queryKey: ['report-depreciation'],
    queryFn: reportService.getDepreciationReport,
    enabled: activeTab === 'depreciation',
  });

  // 3. Form 13 Sayım Döküm Cetveli
  const { data: form13Report = [], isLoading: isForm13Loading } = useQuery<Form13ReportItem[]>({
    queryKey: ['report-form13', selectedDeptId],
    queryFn: () => reportService.getForm13Report(selectedDeptId ? Number(selectedDeptId) : undefined),
    enabled: activeTab === 'form13',
  });

  // 4. Hurda / Terkin Raporu
  const { data: disposalReport = [], isLoading: isDisposalLoading } = useQuery<DisposalReportItem[]>({
    queryKey: ['report-disposal'],
    queryFn: reportService.getDisposalReport,
    enabled: activeTab === 'disposal',
  });

  // 5. Veri Kalitesi Raporu
  const { data: qualityReport, isLoading: isQualityLoading } = useQuery({
    queryKey: ['report-data-quality'],
    queryFn: enterpriseService.getDataQualityReport,
    enabled: activeTab === 'dataQuality',
  });

  // 6. Özel Rapor Durumları & Kayıtlı Görünümler
  const [customColumns, setCustomColumns] = useState<string[]>([
    'code', 'barcode', 'name', 'category', 'department', 'location', 'cost', 'netBookValue', 'status'
  ]);
  const [selectedSavedViewId, setSelectedSavedViewId] = useState<number | ''>(1);
  const [customDeptId, setCustomDeptId] = useState<string>('');
  const [customStatus, setCustomStatus] = useState<string>('');
  const [customSearch, setCustomSearch] = useState<string>('');
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [newViewDesc, setNewViewDesc] = useState('');

  const { data: savedViews = [], refetch: refetchSavedViews } = useQuery<SavedReportView[]>({
    queryKey: ['saved-views'],
    queryFn: reportService.getSavedViews,
    enabled: activeTab === 'custom',
  });

  const {
    data: customReport,
    isLoading: isCustomLoading,
    refetch: refetchCustomReport,
    isRefetching: isCustomRefetching,
  } = useQuery<CustomReportResult>({
    queryKey: ['custom-report', customColumns, customDeptId, customStatus, customSearch],
    queryFn: () =>
      reportService.generateCustomReport({
        columns: customColumns,
        departmentId: customDeptId ? Number(customDeptId) : undefined,
        status: customStatus || undefined,
        q: customSearch || undefined,
      }),
    enabled: activeTab === 'custom',
  });

  const handleSelectSavedView = (viewIdStr: string) => {
    if (!viewIdStr) {
      setSelectedSavedViewId('');
      return;
    }
    const vid = Number(viewIdStr);
    setSelectedSavedViewId(vid);
    const view = savedViews.find((v) => v.id === vid);
    if (view) {
      try {
        const parsedCols = JSON.parse(view.selectedColumns);
        if (Array.isArray(parsedCols)) setCustomColumns(parsedCols);
      } catch {
        const cols = view.selectedColumns.split(',').map((s) => s.trim());
        setCustomColumns(cols);
      }
      try {
        if (view.filterCriteria) {
          const parsedFilters = JSON.parse(view.filterCriteria);
          if (parsedFilters.status) setCustomStatus(parsedFilters.status);
          if (parsedFilters.departmentId) setCustomDeptId(String(parsedFilters.departmentId));
        }
      } catch {
        /* geçersiz JSON filtre kriteri yoksayılır */
      }
      showToast(`'${view.viewName}' görünümü yüklendi.`, 'info');
    }
  };

  const handleToggleColumn = (colId: string) => {
    setCustomColumns((prev) => {
      if (prev.includes(colId)) {
        if (prev.length <= 1) {
          showToast('En az bir sütun seçili kalmalıdır.', 'error');
          return prev;
        }
        return prev.filter((c) => c !== colId);
      } else {
        return [...prev, colId];
      }
    });
  };

  const handleSaveViewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViewName.trim()) {
      showToast('Görünüm adı zorunludur.', 'error');
      return;
    }
    try {
      const created = await reportService.createSavedView({
        viewName: newViewName.trim(),
        description: newViewDesc.trim() || undefined,
        selectedColumns: JSON.stringify(customColumns),
        filterCriteria: JSON.stringify({
          status: customStatus || undefined,
          departmentId: customDeptId ? Number(customDeptId) : undefined,
        }),
      });
      showToast(`'${created.viewName}' görünümü başarıyla kaydedildi.`, 'success');
      setIsSaveModalOpen(false);
      setNewViewName('');
      setNewViewDesc('');
      await refetchSavedViews();
      setSelectedSavedViewId(created.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Görünüm kaydedilemedi.';
      showToast(msg, 'error');
    }
  };

  const handleDeleteSavedView = async (id: number) => {
    if (!window.confirm('Bu kayıtlı görünümü silmek istediğinize emin misiniz?')) return;
    try {
      await reportService.deleteSavedView(id);
      showToast('Kayıtlı görünüm silindi.', 'success');
      await refetchSavedViews();
      setSelectedSavedViewId('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Görünüm silinemedi.';
      showToast(msg, 'error');
    }
  };

  // Filtrelemeler
  const q = searchQuery.toLowerCase().trim();

  const filteredDep = depReport.filter((it) => {
    const matchSearch =
      !q ||
      it.assetCode.toLowerCase().includes(q) ||
      it.assetName.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      (it.departmentName && it.departmentName.toLowerCase().includes(q));
    const matchDept = !selectedDeptId || it.departmentName === departments.find((d) => String(d.id) === selectedDeptId)?.name;
    return matchSearch && matchDept;
  });

  const filteredForm13 = form13Report.filter((it) => {
    return (
      !q ||
      it.assetCode.toLowerCase().includes(q) ||
      it.assetName.toLowerCase().includes(q) ||
      it.accountCode.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.location.toLowerCase().includes(q)
    );
  });

  const filteredDisposal = disposalReport.filter((it) => {
    return (
      !q ||
      it.assetCode.toLowerCase().includes(q) ||
      it.assetName.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.departmentName.toLowerCase().includes(q) ||
      it.disposalReason.toLowerCase().includes(q)
    );
  });

  // Toplam Hesaplamaları
  const depOriginal = filteredDep.reduce((acc, it) => acc + (it.originalValue || 0), 0);
  const depAccumulated = filteredDep.reduce((acc, it) => acc + (it.accumulatedDepreciation || 0), 0);
  const depBookValue = filteredDep.reduce((acc, it) => acc + (it.currentBookValue || 0), 0);

  const form13TotalValue = filteredForm13.reduce((acc, it) => acc + (it.totalPrice || 0), 0);
  const disposalTotalValue = filteredDisposal.reduce((acc, it) => acc + (it.originalValue || 0), 0);

  const handleExportCsv = () => {
    let filename = 'Gebze_Belediyesi_Amortisman_Raporu_2026.csv';
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (activeTab === 'form13') {
      filename = 'Tasinir_Sayim_ve_Dokum_Cetveli_Form13.csv';
      headers = ['Hesap Kodu', 'Varlık Kodu', 'Demirbaş Adı', 'Kategori', 'Müdürlük / Ambar', 'Konum', 'Miktar', 'Birim', 'Birim Değer', 'Toplam Tutar', 'Durum', 'Kondisyon'];
      rows = filteredForm13.map(it => [
        it.accountCode, it.assetCode, `"${it.assetName.replace(/"/g, '""')}"`, `"${it.category.replace(/"/g, '""')}"`,
        `"${it.departmentName.replace(/"/g, '""')}"`, `"${it.location.replace(/"/g, '""')}"`,
        it.quantity, it.unit, it.unitPrice, it.totalPrice, it.status, it.conditionStatus
      ]);
    } else if (activeTab === 'disposal') {
      filename = 'Hurda_Terkin_ve_Zayiat_Raporu.csv';
      headers = ['Varlık Kodu', 'Demirbaş Adı', 'Kategori', 'Müdürlük', 'Durum', 'Edinim Bedeli', 'Terkin Tarihi', 'Gerekçe'];
      rows = filteredDisposal.map(it => [
        it.assetCode, `"${it.assetName.replace(/"/g, '""')}"`, `"${it.category.replace(/"/g, '""')}"`,
        `"${it.departmentName.replace(/"/g, '""')}"`, it.lifecycleStatus, it.originalValue, it.disposalDate, `"${it.disposalReason.replace(/"/g, '""')}"`
      ]);
    } else if (activeTab === 'custom') {
      filename = 'Gebze_Belediyesi_Ozel_Dinamik_Rapor_2026.csv';
      const colDefs = customColumns.map((c) => AVAILABLE_COLUMNS.find((ac) => ac.id === c) || { id: c, label: c });
      headers = colDefs.map((c) => c.label);
      rows = (customReport?.rows || []).map((row) =>
        colDefs.map((c) => {
          const val = row[c.id];
          if (val == null) return '""';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
      );
    } else {
      headers = [
        'Varlık Kodu', 'Demirbaş Adı', 'Kategori', 'Müdürlük', 'Edinim Tarihi',
        'İlk Bedel TL', 'Faydalı Ömür Yıl', 'Yıllık Oran', 'Birikmiş Amortisman TL',
        'Güncel Net Defter Değeri TL', 'Durum'
      ];
      rows = filteredDep.map(it => [
        it.assetCode, `"${(it.assetName || '').replace(/"/g, '""')}"`, `"${(it.category || '').replace(/"/g, '""')}"`,
        `"${(it.departmentName || '').replace(/"/g, '""')}"`, it.acquisitionDate || '',
        it.originalValue || 0, it.usefulLifeYears || 0, it.annualDepreciationRate || 0,
        it.accumulatedDepreciation || 0, it.currentBookValue || 0, it.status || ''
      ]);
    }

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Rapor CSV formatında başarıyla indirildi.', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Başlık ve Butonlar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Raporlama ve Amortisman Analizi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Resmi Taşınır Mal Yönetmeliği Form 13 Sayım Cetveli, Amortisman Defteri ve Terkin Raporları
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-all shadow-xs"
            title="Excel uyumlu UTF-8 CSV İndir"
          >
            <Download className="w-4 h-4" />
            CSV Olarak İndir
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-800 text-white hover:bg-slate-900 transition-all shadow-xs"
            title="Resmi Şablonda Yazdır veya PDF Kaydet"
          >
            <Printer className="w-4 h-4" />
            Yazdır / PDF
          </button>
        </div>
      </div>

      {/* Rapor Sekmeleri */}
      <div className="border-b border-slate-200 flex items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('depreciation')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'depreciation'
              ? 'border-gebze-navy text-gebze-navy bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <TrendingDown className="w-4 h-4" />
          Amortisman & Net Defter Değeri
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('form13')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'form13'
              ? 'border-gebze-navy text-gebze-navy bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Taşınır Sayım ve Döküm Cetveli (Form 13)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('disposal')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'disposal'
              ? 'border-gebze-navy text-gebze-navy bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          Hurda, Terkin ve Zayiat Cetveli
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dataQuality')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'dataQuality'
              ? 'border-gebze-navy text-gebze-navy bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Veri Kalitesi & Sayıştay Denetim Uygunluğu
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('custom')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'custom'
              ? 'border-gebze-navy text-gebze-navy bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 text-teal-600" />
          Özel Rapor Oluşturucu (Dinamik Kolon & Görünümler)
        </button>
      </div>

      {/* Filtre Çubuğu (Standart Sekmeler İçin) */}
      {activeTab !== 'custom' && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs print:hidden">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Kod, ad, hesap veya açıklama ara..."
            />
          </div>

          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-slate-400" />
            <select
              aria-label="Müdürlük filtresi"
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-gebze-navy/20"
            >
              <option value="">Tüm Harcama Birimleri / Müdürlükler</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* 1. SEKME: AMORTİSMAN RAPORU */}
      {activeTab === 'depreciation' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
            <StatCard
              title="Toplam Edinim Bedeli"
              value={formatCurrency(depOriginal)}
              subtitle="Raporlanan Varlıkların İlk Maliyeti"
              color="blue"
              icon={<Coins className="w-6 h-6" />}
            />
            <StatCard
              title="Birikmiş Amortisman"
              value={formatCurrency(depAccumulated)}
              subtitle="Bugüne Kadar Düşülen Yıpranma"
              color="amber"
              icon={<TrendingDown className="w-6 h-6" />}
            />
            <StatCard
              title="Güncel Net Defter Değeri"
              value={formatCurrency(depBookValue)}
              subtitle="Aktif Net Bilanço Değeri"
              color="emerald"
              icon={<CheckCircle2 className="w-6 h-6" />}
            />
          </div>

          <Card
            title={`Amortisman ve Net Defter Değeri Raporu (${filteredDep.length} Varlık)`}
            subtitle="TMS-16 ve Taşınır Mal Yönetmeliği amortisman hesaplama tablosu"
          >
            <div
              tabIndex={0}
              aria-label="Amortisman ve net defter değeri tablosu"
              className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto print:max-h-none scrollbar-thin focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <table className="w-full text-left text-sm print:text-xs">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3">Varlık Kodu</th>
                    <th className="py-2.5 px-3">Demirbaş Adı</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Harcama Birimi</th>
                    <th className="py-2.5 px-2 text-center">Edinim</th>
                    <th className="py-2.5 px-3 text-right">İlk Bedel</th>
                    <th className="py-2.5 px-2 text-center">Ömür</th>
                    <th className="py-2.5 px-3 text-right">Birikmiş Amortisman</th>
                    <th className="py-2.5 px-3 text-right">Net Defter Değeri</th>
                    <th className="py-2.5 px-2 text-center">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
                  {isDepLoading ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Amortisman verileri hesaplanıyor...
                      </td>
                    </tr>
                  ) : filteredDep.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Kriterlere uygun varlık bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredDep.map((item) => (
                      <tr key={item.assetId} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono font-semibold text-gebze-navy">
                          {item.assetCode}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{item.assetName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{item.category}</td>
                        <td className="py-2.5 px-3 text-slate-600">{item.departmentName}</td>
                        <td className="py-2.5 px-2 text-center font-mono text-slate-500">{item.acquisitionDate}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-900">
                          {formatCurrency(item.originalValue)}
                        </td>
                        <td className="py-2.5 px-2 text-center text-slate-600">
                          {item.usefulLifeYears} yıl (%{item.annualDepreciationRate})
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                          {formatCurrency(item.accumulatedDepreciation)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                          {formatCurrency(item.currentBookValue)}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <StatusBadge status={item.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 2. SEKME: FORM 13 SAYIM VE DÖKÜM CETVELİ (RESMİ MEVZUAT FORMATI) */}
      {activeTab === 'form13' && (
        <div className="space-y-6">
          {/* Yazdırma Anteti (Sadece Print'te Çıkar) */}
          <div className="hidden print:block text-center border-b pb-4 mb-4">
            <h2 className="text-base font-bold uppercase tracking-wider text-slate-900">
              T.C. GEBZE BELEDİYE BAŞKANLIĞI
            </h2>
            <h3 className="text-sm font-semibold uppercase text-slate-700 mt-1">
              TAŞINIR MAL YÖNETMELİĞİ &mdash; TAŞINIR SAYIM VE DÖKÜM CETVELİ (ÖRNEK NO: 13)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Sayım Tarihi: {new Date().toLocaleDateString('tr-TR')} &bull; Birim:{' '}
              {departments.find((d) => String(d.id) === selectedDeptId)?.name || 'Tüm Harcama Birimleri'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:hidden">
            <StatCard
              title="Kayıtlı Taşınır Adedi"
              value={filteredForm13.length}
              subtitle="Sayımı Yapılan Demirbaş Kalemi"
              color="blue"
              icon={<FileSpreadsheet className="w-6 h-6" />}
            />
            <StatCard
              title="Toplam Cetvel Değeri"
              value={formatCurrency(form13TotalValue)}
              subtitle="Sayım Döküm Toplam Kayıtlı Tutarı"
              color="emerald"
              icon={<Coins className="w-6 h-6" />}
            />
          </div>

          <Card
            title={`Taşınır Sayım ve Döküm Cetveli (Form 13) - ${filteredForm13.length} Kalem`}
            subtitle="Taşınır Mal Yönetmeliği hesap kodları ve fiziki envanter dökümü"
          >
            <div
              tabIndex={0}
              aria-label="Taşınır sayım ve döküm cetveli tablosu"
              className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto print:max-h-none scrollbar-thin focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <table className="w-full text-left text-sm print:text-[10px]">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3">Hesap Kodu</th>
                    <th className="py-2.5 px-3">Taşınır Kodu</th>
                    <th className="py-2.5 px-3">Taşınır Adı ve Tanımı</th>
                    <th className="py-2.5 px-3">Harcama Birimi</th>
                    <th className="py-2.5 px-3">Bulunduğu Mahal</th>
                    <th className="py-2.5 px-2 text-center">Miktar</th>
                    <th className="py-2.5 px-2 text-center">Birim</th>
                    <th className="py-2.5 px-3 text-right">Birim Değer</th>
                    <th className="py-2.5 px-3 text-right">Toplam Tutar</th>
                    <th className="py-2.5 px-2 text-center">Fiziki Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 text-xs print:text-[10px]">
                  {isForm13Loading ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Form 13 verileri derleniyor...
                      </td>
                    </tr>
                  ) : filteredForm13.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        Cetvele uygun kayıt bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredForm13.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3 font-mono font-bold text-slate-800 bg-slate-50/50">
                          {item.accountCode}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-gebze-navy">
                          {item.assetCode}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">{item.assetName}</td>
                        <td className="py-2 px-3 text-slate-600">{item.departmentName}</td>
                        <td className="py-2 px-3 text-slate-600">{item.location}</td>
                        <td className="py-2 px-2 text-center font-bold text-slate-800">{item.quantity}</td>
                        <td className="py-2 px-2 text-center text-slate-500">{item.unit}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(item.totalPrice)}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {item.conditionStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Resmi Onay ve İmza Alanları (Yazdırma için) */}
            <div className="hidden print:grid grid-cols-3 gap-8 pt-8 mt-6 border-t text-center text-xs">
              <div>
                <p className="font-bold">Sayım Kurulu Başkanı</p>
                <div className="h-16"></div>
                <p className="text-slate-500">İmza / Mühür</p>
              </div>
              <div>
                <p className="font-bold">Sayım Kurulu Üyesi</p>
                <div className="h-16"></div>
                <p className="text-slate-500">İmza</p>
              </div>
              <div>
                <p className="font-bold">Taşınır Kayıt Yetkilisi</p>
                <div className="h-16"></div>
                <p className="text-slate-500">İmza</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* 3. SEKME: HURDA, TERKİN VE ZAYİAT RAPORU */}
      {activeTab === 'disposal' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:hidden">
            <StatCard
              title="Terkin Edilen Varlık"
              value={filteredDisposal.length}
              subtitle="Hurda, Zayiat veya Satış Kayıtları"
              color="amber"
              icon={<Trash2 className="w-6 h-6" />}
            />
            <StatCard
              title="Terkin Edilen Değer"
              value={formatCurrency(disposalTotalValue)}
              subtitle="Envanterden Düşülen İlk Değer"
              color="blue"
              icon={<Coins className="w-6 h-6" />}
            />
          </div>

          <Card
            title={`Hurda, Terkin ve Zayiat Cetveli (${filteredDisposal.length} Varlık)`}
            subtitle="Ekonomik ömrünü tamamlamış (HEK), çalınmış veya kayıptan terkin edilen varlıklar"
          >
            <div
              tabIndex={0}
              aria-label="Hurda, terkin ve zayiat cetveli tablosu"
              className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto print:max-h-none scrollbar-thin focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <table className="w-full text-left text-sm print:text-xs">
                <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3">Varlık Kodu</th>
                    <th className="py-2.5 px-3">Demirbaş Adı</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Harcama Birimi</th>
                    <th className="py-2.5 px-2 text-center">Durum</th>
                    <th className="py-2.5 px-3 text-right">Edinim Bedeli</th>
                    <th className="py-2.5 px-3 text-center">Terkin Tarihi</th>
                    <th className="py-2.5 px-4">Terkin / Hurda Gerekçesi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
                  {isDisposalLoading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Terkin verileri yükleniyor...
                      </td>
                    </tr>
                  ) : filteredDisposal.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Hurdaya ayrılmış veya terkin edilmiş varlık bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    filteredDisposal.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono font-semibold text-gebze-navy">
                          {item.assetCode}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{item.assetName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{item.category}</td>
                        <td className="py-2.5 px-3 text-slate-600">{item.departmentName}</td>
                        <td className="py-2.5 px-2 text-center">
                          <StatusBadge status={item.lifecycleStatus} />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900">
                          {formatCurrency(item.originalValue)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">{item.disposalDate}</td>
                        <td className="py-2.5 px-4 text-slate-600 italic">{item.disposalReason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 4. Veri Kalitesi & Sayıştay Denetim Uygunluğu Sekmesi */}
      {activeTab === 'dataQuality' && (
        <div className="space-y-6">
          {/* Kalite Skor ve Risk Kartları */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Veri Sağlık Skoru</div>
              <div className={`text-2xl font-black mt-1 ${
                (qualityReport?.qualityScore ?? 100) >= 80 ? 'text-emerald-600' : (qualityReport?.qualityScore ?? 100) >= 50 ? 'text-amber-600' : 'text-rose-600'
              }`}>
                %{qualityReport?.qualityScore ?? 100}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Toplam {qualityReport?.totalAssets ?? 0} demirbaş</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Seri No Eksik</div>
              <div className="text-2xl font-black text-amber-600 mt-1">
                {qualityReport?.missingSerialNumberCount ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Fabrika seri numarası boş</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Mükerrer Seri No</div>
              <div className="text-2xl font-black text-amber-600 mt-1">
                {qualityReport?.duplicateSerialCount ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Birden fazla kayıtta aynı seri</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Konumu Tanımsız</div>
              <div className="text-2xl font-black text-rose-600 mt-1">
                {qualityReport?.missingLocationCount ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Bina/oda eşleştirmesi eksik</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Zimmetsiz Aktif</div>
              <div className="text-2xl font-black text-blue-600 mt-1">
                {qualityReport?.unassignedActiveCount ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Kullanımda ama zimmetsiz</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <div className="text-[11px] text-slate-500 font-semibold uppercase">Sıfır Bedelli</div>
              <div className="text-2xl font-black text-rose-600 mt-1">
                {qualityReport?.zeroCostCount ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Defter değeri boş veya 0</div>
            </div>
          </div>

          {/* Eksiklikler ve Aksiyon Tablosu */}
          <Card
            title={`İyileştirme Gerektiren Demirbaşlar (${qualityReport?.issues?.length || 0})`}
            subtitle="Sayıştay denetimi öncesi tamamlanması gereken sicil ve künye eksiklikleri listesi"
          >
            <div
              tabIndex={0}
              aria-label="Veri kalitesi iyileştirme tablosu"
              className="overflow-x-auto max-h-[calc(100vh-360px)] overflow-y-auto scrollbar-thin focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase border-b border-slate-200 sticky top-0">
                  <tr>
                    <th scope="col" className="py-2.5 px-3">Varlık Kodu</th>
                    <th scope="col" className="py-2.5 px-3">Demirbaş Adı</th>
                    <th scope="col" className="py-2.5 px-3">Harcama Birimi</th>
                    <th scope="col" className="py-2.5 px-3">Sorun Türü</th>
                    <th scope="col" className="py-2.5 px-3">Açıklama</th>
                    <th scope="col" className="py-2.5 px-3 text-center">Risk Seviyesi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isQualityLoading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">Veri kalitesi taranıyor...</td>
                    </tr>
                  ) : (!qualityReport?.issues || qualityReport.issues.length === 0) ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-emerald-600 font-semibold">
                        Tebrikler! Kurumsal envanterde eksik veya kusurlu veri kaydı tespit edilmedi (%100 Tamlık).
                      </td>
                    </tr>
                  ) : (
                    qualityReport.issues.map((iss, idx) => (
                      <tr key={`${iss.assetId}-${iss.issueType}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{iss.assetCode}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">{iss.assetName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{iss.departmentName || 'Belirtilmedi'}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                            {DATA_QUALITY_ISSUE_LABELS[iss.issueType] ?? iss.issueType}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{iss.description}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            iss.issueSeverity === 'HIGH' ? 'bg-rose-100 text-rose-800' : iss.issueSeverity === 'LOW' ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {iss.issueSeverity === 'HIGH' ? 'YÜKSEK' : iss.issueSeverity === 'LOW' ? 'DÜŞÜK' : 'ORTA'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Disclaimer */}
            <div className="mt-4 p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900">
              <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş veri kalitesi denetim raporu taslağıdır. Bilgiler Taşınır Kayıt Yetkilisi onayına tabidir.
            </div>
          </Card>
        </div>
      )}

      {/* 5. SEKME: ÖZEL RAPOR OLUŞTURUCU (DİNAMİK KOLON & KAYITLI GÖRÜNÜMLER) */}
      {activeTab === 'custom' && (
        <div className="space-y-6">
          {/* Kayıtlı Görünüm Seçici ve Üst Kontrol Çubuğu */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="text-xs font-bold text-slate-700">Kayıtlı Şablon / Görünüm:</span>
              </div>
              <select
                aria-label="Kayıtlı rapor şablonu"
                value={selectedSavedViewId}
                onChange={(e) => handleSelectSavedView(e.target.value)}
                className="text-xs font-semibold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                <option value="">-- Özel Seçim Yapılandırması --</option>
                {savedViews.map((sv) => (
                  <option key={sv.id} value={sv.id}>
                    {sv.viewName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIsSaveModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition-colors"
                title="Mevcut kolon ve filtre ayarlarını yeni şablon olarak kaydet"
              >
                <Plus className="w-3.5 h-3.5" />
                Farklı Kaydet
              </button>

              {selectedSavedViewId && (
                <button
                  type="button"
                  onClick={() => handleDeleteSavedView(Number(selectedSavedViewId))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
                  title="Seçili kayıtlı şablonu sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Şablonu Sil
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 self-end lg:self-auto">
              <button
                type="button"
                onClick={() => refetchCustomReport()}
                disabled={isCustomLoading || isCustomRefetching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-all shadow-2xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCustomRefetching ? 'animate-spin text-teal-600' : ''}`} />
                Yenile
              </button>
            </div>
          </div>

          {/* Dinamik Kolon Seçim Paneli */}
          <Card
            title={`Dinamik Sütun Seçimi (${customColumns.length} / ${AVAILABLE_COLUMNS.length} Aktif)`}
            subtitle="Rapor tablosunda ve CSV çıktısında yer almasını istediğiniz sütunları işaretleyiniz."
            action={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomColumns(AVAILABLE_COLUMNS.map((c) => c.id))}
                  className="text-[11px] font-bold text-teal-700 hover:underline px-2 py-1"
                >
                  Tümünü Seç
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() =>
                    setCustomColumns([
                      'code', 'barcode', 'name', 'category', 'department', 'location', 'cost', 'netBookValue', 'status'
                    ])
                  }
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-800 px-2 py-1"
                >
                  Varsayılana Dön
                </button>
              </div>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {['Temel Bilgiler', 'Lokasyon & Zimmet', 'Maliyet & Değerleme', 'Teknik Bilgiler'].map((grp) => (
                <div key={grp} className="bg-slate-50/70 p-3 rounded-xl border border-slate-200/70 space-y-2">
                  <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80 pb-1.5">
                    {grp}
                  </h4>
                  <div className="space-y-1.5 pt-1">
                    {AVAILABLE_COLUMNS.filter((c) => c.group === grp).map((col) => {
                      const isChecked = customColumns.includes(col.id);
                      return (
                        <label
                          key={col.id}
                          className={`flex items-center gap-2 p-1.5 rounded-lg text-xs cursor-pointer select-none transition-colors ${
                            isChecked
                              ? 'bg-white font-semibold text-slate-900 border border-slate-200/90 shadow-2xs'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleColumn(col.id)}
                            className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300"
                          />
                          <span>{col.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Filtreleme Kriterleri */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 print:hidden">
            <div className="flex-1 max-w-md">
              <SearchInput
                value={customSearch}
                onChange={setCustomSearch}
                placeholder="Varlık kodu, demirbaş adı veya arama..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-slate-400" />
                <select
                  aria-label="Özel rapor müdürlük filtresi"
                  value={customDeptId}
                  onChange={(e) => setCustomDeptId(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">Tüm Müdürlükler</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <select
                aria-label="Özel rapor durum filtresi"
                value={customStatus}
                onChange={(e) => setCustomStatus(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                <option value="">Tüm Durumlar</option>
                <option value="Aktif">Aktif</option>
                <option value="Zimmetli">Zimmetli</option>
                <option value="Depoda">Depoda</option>
                <option value="Bakımda">Bakımda</option>
                <option value="Hurda">Hurda / Terkin</option>
              </select>
            </div>
          </div>

          {/* Özet KPI Kartları */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
            <StatCard
              title="Filtrelenen Varlık Sayısı"
              value={customReport?.totalCount || 0}
              subtitle="Kriterlere Uyan Toplam Taşınır"
              color="blue"
              icon={<Coins className="w-6 h-6" />}
            />
            <StatCard
              title="Toplam İlk Maliyet Bedeli"
              value={formatCurrency(customReport?.totalCost || 0)}
              subtitle="Raporlanan Demirbaşların Satın Alma Tutarı"
              color="amber"
              icon={<Coins className="w-6 h-6" />}
            />
            <StatCard
              title="Toplam Güncel Defter Değeri"
              value={formatCurrency(customReport?.totalNetBookValue || 0)}
              subtitle="Amortisman Düşülmüş Net Bakiye"
              color="emerald"
              icon={<TrendingDown className="w-6 h-6" />}
            />
          </div>

          {/* Dinamik Sonuç Tablosu */}
          <Card
            title={`Özel Rapor Sonuçları (${customReport?.rows?.length || 0} Kayıt)`}
            subtitle="Seçtiğiniz dinamik sütun ve filtre kriterlerine göre gerçek zamanlı üretilen rapor"
          >
            <div
              tabIndex={0}
              aria-label="Özel rapor sonuçları tablosu"
              className="overflow-x-auto max-h-[calc(100vh-380px)] overflow-y-auto scrollbar-thin focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    {customColumns.map((colId) => {
                      const colDef = AVAILABLE_COLUMNS.find((c) => c.id === colId);
                      return (
                        <th key={colId} scope="col" className="py-2.5 px-3 whitespace-nowrap">
                          {colDef?.label || colId}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isCustomLoading ? (
                    <tr>
                      <td colSpan={customColumns.length} className="py-8 text-center text-slate-400">
                        Özel rapor derleniyor ve hesaplanıyor...
                      </td>
                    </tr>
                  ) : (!customReport?.rows || customReport.rows.length === 0) ? (
                    <tr>
                      <td colSpan={customColumns.length} className="py-8 text-center text-slate-400">
                        Belirtilen arama ve filtre kriterlerine uygun varlık kaydı bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    customReport.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        {customColumns.map((colId) => {
                          const val = row[colId];
                          return (
                            <td key={colId} className="py-2.5 px-3 whitespace-nowrap">
                              {colId === 'status' ? (
                                <StatusBadge status={String(val || '')} />
                              ) : colId === 'cost' || colId === 'netBookValue' ? (
                                <span className="font-semibold text-slate-900 font-mono">
                                  {formatCurrency(Number(val || 0))}
                                </span>
                              ) : colId === 'code' || colId === 'barcode' ? (
                                <span className="font-mono font-bold text-gebze-navy">
                                  {String(val || '-')}
                                </span>
                              ) : (
                                <span className="text-slate-700">
                                  {val != null && val !== '' ? String(val) : '-'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>
                <strong>Dinamik Rapor Güvencesi:</strong> Kolon seçimleriniz ve filtre kriterleriniz doğrudan Oracle 23ai veri ambarında indekslenmiş ilişkisel sorgularla yürütülür.
              </span>
              <span className="font-mono text-slate-400 text-[10px]">
                {customReport?.rows?.length || 0} satır gösteriliyor
              </span>
            </div>
          </Card>

          {/* Kayıtlı Görünüm Ekleme Modalı */}
          <Modal
            isOpen={isSaveModalOpen}
            onClose={() => setIsSaveModalOpen(false)}
            title="Özel Rapor Görünümünü Kaydet"
            subtitle="Mevcut kolon ve filtre tercihlerinizi kurum genelinde yeniden kullanmak üzere saklayın"
            maxWidth="md"
          >
            <form onSubmit={handleSaveViewSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Şablon / Görünüm Adı <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  placeholder="Örn: Garanti Takip & Bilişim Envanteri"
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Açıklama (Opsiyonel)
                </label>
                <textarea
                  rows={2}
                  value={newViewDesc}
                  onChange={(e) => setNewViewDesc(e.target.value)}
                  placeholder="Raporun amacı ve kapsamı..."
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/20 resize-none"
                />
              </div>

              <div>
                <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Kaydedilecek Kolonlar ({customColumns.length})
                </span>
                <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                  {customColumns.map((colId) => {
                    const colDef = AVAILABLE_COLUMNS.find((c) => c.id === colId);
                    return (
                      <span
                        key={colId}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs"
                      >
                        {colDef?.label || colId}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white shadow-xs"
                >
                  Görünümü Kaydet
                </button>
              </div>
            </form>
          </Modal>
        </div>
      )}
    </div>
  );
};
