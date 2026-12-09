import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Building2,
  Users,
  CheckCircle2,
  Archive,
  Wrench,
  Coins,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  ClipboardCheck,
  TrendingDown,
  AlertOctagon,
  Info,
  BarChart3,
  Calendar,
} from 'lucide-react';
import { dashboardService } from '../../services/dashboardService';
import { enterpriseService } from '../../services/enterpriseService';
import { hierarchyService } from '../../services/hierarchyService';
import { useAuth } from '../../hooks/useAuth';
import { StatCard, StatCardSkeleton } from '../../components/common/StatCard';
import { Card } from '../../components/common/Card';
import { StatusBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { SearchInput } from '../../components/common/SearchInput';
import { Modal } from '../../components/common/Modal';
import { formatCurrency, formatDateTime, formatNumber } from '../../components/common/formatters';
import { Room } from '../../types/hierarchy';
import { Asset } from '../../types/asset';

interface PriorityAlertItem {
  id: string;
  level: 'KRITIK' | 'UYARI' | 'BILGI';
  title: string;
  detail: string;
  countText?: string;
  actionLabel: string;
  onAction: () => void;
}

export const DashboardView: React.FC = () => {
  const navigate = useNavigate();
  const { user, mustChangePassword } = useAuth();
  const [deptSearch, setDeptSearch] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [hoveredLifecycleIdx, setHoveredLifecycleIdx] = useState<number | null>(null);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('tr-TR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const { data: dashboard, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardService.getSummary,
    enabled: !mustChangePassword,
  });

  const canViewDataQuality = Boolean(user && user.role !== 'STAFF' && !mustChangePassword);
  const { data: dataQuality, isLoading: isLoadingQuality } = useQuery({
    queryKey: ['dashboard-data-quality'],
    queryFn: enterpriseService.getDataQualityReport,
    enabled: canViewDataQuality,
    retry: 0,
  });

  // Query for room details when modal is open
  const { data: selectedRoom } = useQuery<Room>({
    queryKey: ['room', selectedRoomId],
    queryFn: () => hierarchyService.getRoomById(selectedRoomId!),
    enabled: selectedRoomId != null,
  });

  const { data: roomAssets = [] } = useQuery<Asset[]>({
    queryKey: ['room-assets', selectedRoomId],
    queryFn: () => hierarchyService.getAssetsInRoom(selectedRoomId!),
    enabled: selectedRoomId != null,
  });

  const priorityAlerts = useMemo<PriorityAlertItem[]>(() => {
    if (!dashboard) return [];
    const list: PriorityAlertItem[] = [];

    if ((dashboard.pendingApprovalsCount || 0) > 0) {
      list.push({
        id: 'pending-approvals',
        level: 'KRITIK',
        title: 'Dört Göz Onayı Bekleyen Talepler',
        detail: 'Hurda, terkin ve devir işlemleri komisyon/yönetici onayı bekliyor.',
        countText: `${formatNumber(dashboard.pendingApprovalsCount)} talep`,
        actionLabel: 'Onaylara Git',
        onAction: () => navigate('/approvals'),
      });
    }

    if (dashboard.conditionAlerts && dashboard.conditionAlerts.length > 0) {
      list.push({
        id: 'condition-alerts',
        level: 'KRITIK',
        title: 'Onarım Gerektiren / Yıpranmış Demirbaşlar',
        detail: `${dashboard.conditionAlerts[0].name} (${dashboard.conditionAlerts[0].code}) ve benzeri varlıklar kontrol edilmeli.`,
        countText: `${formatNumber(dashboard.conditionAlerts.length)} varlık`,
        actionLabel: 'Bakım Listesi',
        onAction: () => navigate('/assets?status=BAKIMDA'),
      });
    }

    if ((dataQuality?.duplicateSerialCount || 0) > 0) {
      list.push({
        id: 'dq-dup-serial',
        level: 'KRITIK',
        title: 'Mükerrer Seri Numarası Tespit Edildi',
        detail: 'Aynı seri numarasını paylaşan taşınır kayıtlarının denetlenmesi gerekir.',
        countText: `${formatNumber(dataQuality?.duplicateSerialCount)} çakışma`,
        actionLabel: 'Raporu İncele',
        onAction: () => navigate('/reports'),
      });
    }

    if (dashboard.warrantyAlerts && dashboard.warrantyAlerts.length > 0) {
      list.push({
        id: 'warranty-alerts',
        level: 'UYARI',
        title: 'Garanti Süresi 90 Gün İçinde Dolacaklar',
        detail: `${dashboard.warrantyAlerts[0].name} (${dashboard.warrantyAlerts[0].warrantyEndDate}) dahil garanti bitişleri yaklaşıyor.`,
        countText: `${formatNumber(dashboard.warrantyAlerts.length)} varlık`,
        actionLabel: 'Envanterde Gör',
        onAction: () => navigate('/assets'),
      });
    }

    if ((dataQuality?.unassignedActiveCount || 0) > 0) {
      list.push({
        id: 'dq-unassigned',
        level: 'UYARI',
        title: 'Zimmeti Eksik Aktif Varlıklar',
        detail: 'Kullanımda görünüp sorumlu personel zimmeti tanımlanmamış kayıtlar bulunuyor.',
        countText: `${formatNumber(dataQuality?.unassignedActiveCount)} kayıt`,
        actionLabel: 'Zimmetlere Git',
        onAction: () => navigate('/assignments'),
      });
    }

    if ((dataQuality?.missingLocationCount || 0) > 0) {
      list.push({
        id: 'dq-location',
        level: 'UYARI',
        title: 'Konum / Oda Bilgisi Eksik Varlıklar',
        detail: 'Fiziksel sayım mutabakatı için bina ve oda eşlemesi tamamlanmalı.',
        countText: `${formatNumber(dataQuality?.missingLocationCount)} kayıt`,
        actionLabel: 'Envantere Git',
        onAction: () => navigate('/assets'),
      });
    }

    if ((dataQuality?.missingSerialNumberCount || 0) > 0 || (dataQuality?.zeroCostCount || 0) > 0) {
      const count = (dataQuality?.missingSerialNumberCount || 0) + (dataQuality?.zeroCostCount || 0);
      list.push({
        id: 'dq-metadata',
        level: 'BILGI',
        title: 'Eksik Seri No / Sıfır Maliyet Bedeli Kayıtları',
        detail: `Seri no eksik: ${formatNumber(dataQuality?.missingSerialNumberCount || 0)} • Bedelsiz/0 tutar: ${formatNumber(dataQuality?.zeroCostCount || 0)}`,
        countText: `${formatNumber(count)} kontrol`,
        actionLabel: 'Veri Kalitesi',
        onAction: () => navigate('/reports'),
      });
    }

    return list;
  }, [dashboard, dataQuality, navigate]);

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Gösterge paneli yükleniyor">
        <div className="h-12 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 animate-pulse" />
          <div className="h-72 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-6 text-center text-rose-700 dark:text-rose-300">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-rose-500" />
        <h1 className="text-base font-bold">Gösterge Paneli Yüklenemedi</h1>
        <p className="text-xs sm:text-sm mt-1">{(error as Error)?.message || 'Sunucu ile iletişim kurulamadı.'}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
        >
          Yeniden Dene
        </button>
      </div>
    );
  }

  const filteredDepts = (dashboard.unitSummaries || []).filter((d) =>
    d.name.toLowerCase().includes(deptSearch.toLowerCase()) ||
    d.code.toLowerCase().includes(deptSearch.toLowerCase()) ||
    (d.managerName && d.managerName.toLowerCase().includes(deptSearch.toLowerCase()))
  );

  const criticalAlertsTotal =
    (dashboard.pendingApprovalsCount || 0) +
    (dashboard.conditionAlerts?.length || 0) +
    (dashboard.warrantyAlerts?.length || 0);

  const scrollToAlerts = () => {
    const el = document.getElementById('dashboard-alerts-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate('/approvals');
    }
  };

  const sortedTrends = (dashboard.acquisitionTrends || [])
    .slice()
    .sort((a, b) => String(a.year).localeCompare(String(b.year)));
  const countSparkline = sortedTrends.map((t) => t.count);
  const valueSparkline = sortedTrends.map((t) => t.totalValue);

  const activePct = dashboard.totalAssets > 0 ? Math.round((dashboard.activeCount / dashboard.totalAssets) * 100) : 0;
  const storagePct = dashboard.totalAssets > 0 ? Math.round((dashboard.inStorageCount / dashboard.totalAssets) * 100) : 0;
  const agingCount = dashboard.agingAssetsCount || dashboard.inactiveCount || 0;

  return (
    <div className="space-y-3.5">
      {/* Kompakt Masaüstü "Bugün" Özet ve Komut Şeridi */}
      <div className="desktop-chrome bg-surface rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex flex-wrap items-center gap-2.5">
          <h1 className="text-[17px] font-semibold text-slate-900 dark:text-slate-50 tracking-[-0.02em]">
            Yönetici Gösterge Paneli
          </h1>

          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">|</span>

          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
            <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span className="capitalize">{todayFormatted}</span>
          </span>

          <span className="inline-flex items-center gap-2 text-xs tabular-nums">
            <button
              type="button"
              onClick={scrollToAlerts}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold transition-colors ${
                criticalAlertsTotal > 0
                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70'
              }`}
            >
              {formatNumber(criticalAlertsTotal)} kritik uyarı
            </button>
            <button
              type="button"
              onClick={() => navigate('/approvals')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
            >
              {formatNumber(dashboard.pendingApprovalsCount || 0)} bekleyen onay
            </button>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/assets')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-brand-900 hover:bg-brand-800 text-white text-xs font-semibold transition-colors"
          >
            <Package className="w-3.5 h-3.5 text-teal-400" />
            Demirbaş Envanteri
          </button>
          <button
            type="button"
            onClick={() => navigate('/assignments')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Zimmet İşlemleri
          </button>
          <button
            type="button"
            onClick={() => navigate('/reports')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Coins className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Amortisman Raporu
          </button>
        </div>
      </div>

      {/* İlk Ekranda Öncelikli 3 Kritik Aksiyon Kartı */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={scrollToAlerts}
          className={`text-left cursor-pointer p-3.5 bg-surface rounded-xl border flex items-center justify-between transition-colors ${
            criticalAlertsTotal > 0
              ? 'border-rose-200 dark:border-rose-900/70 hover:border-rose-400 dark:hover:border-rose-700'
              : 'border-slate-200 dark:border-slate-800 hover:border-teal-500/60'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2 rounded-lg border shrink-0 ${
                criticalAlertsTotal > 0
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">Kritik Uyarılar</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Onay, garanti ve kondisyon</div>
            </div>
          </div>
          <span
            className={`text-lg font-semibold px-2.5 py-0.5 rounded-lg font-mono tabular-nums shrink-0 ${
              criticalAlertsTotal > 0
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : 'bg-subtle text-slate-700 dark:text-slate-200'
            }`}
          >
            {formatNumber(criticalAlertsTotal)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/assets?status=BAKIMDA')}
          className="text-left cursor-pointer p-3.5 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-700 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">Bakım ve Onarım</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">İş emri açık varlıklar</div>
            </div>
          </div>
          <span className="text-lg font-semibold px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-mono tabular-nums shrink-0">
            {formatNumber(dashboard.maintenanceCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/approvals')}
          className="text-left cursor-pointer p-3.5 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800 shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">Dört Göz Onay Bekleyen</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Hurda, terkin ve devir talepleri</div>
            </div>
          </div>
          <span className="text-lg font-semibold px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 font-mono tabular-nums shrink-0">
            {formatNumber(dashboard.pendingApprovalsCount || 0)}
          </span>
        </button>
      </div>

      {/* 8 Tıklanabilir Temel KPI Kartı (Sparkline & Pay Göstergeli) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Toplam Varlık"
          value={dashboard.totalAssets}
          subtitle="Kayıtlı Taşınır & Demirbaş"
          sparkline={countSparkline}
          color="blue"
          icon={<Package className="w-5 h-5" />}
          onClick={() => navigate('/assets')}
        />
        <StatCard
          title="Zimmetli & Kullanımda"
          value={dashboard.activeCount}
          trend={`%${activePct}`}
          subtitle="Personel ve Hizmette"
          color="emerald"
          icon={<CheckCircle2 className="w-5 h-5" />}
          onClick={() => navigate('/assets?status=ZIMMETLENDI')}
        />
        <StatCard
          title="Depoda Bekleyen (Boşta)"
          value={dashboard.inStorageCount}
          trend={`%${storagePct}`}
          subtitle="Tahsis Edilebilir"
          color="indigo"
          icon={<Archive className="w-5 h-5" />}
          onClick={() => navigate('/assets?status=KAYDEDILDI')}
        />
        <StatCard
          title="Hurda / Ömür Sonu Adayı"
          value={agingCount}
          subtitle="5+ Yıl veya Pasif / Terkin"
          color="rose"
          icon={<TrendingDown className="w-5 h-5" />}
          onClick={() => navigate('/assets?status=HURDAYA_AYRILDI')}
        />
        <StatCard
          title="Tahmini Envanter Değeri"
          value={formatCurrency(dashboard.totalEstimatedValue)}
          subtitle="Kayıtlı Defter Tutarı"
          sparkline={valueSparkline}
          color="teal"
          icon={<Coins className="w-5 h-5" />}
          onClick={() => navigate('/reports')}
        />
        <StatCard
          title="Yerleşke & Oda"
          value={`${formatNumber(dashboard.totalBuildings)} / ${formatNumber(dashboard.totalRooms)}`}
          subtitle={`${formatNumber(dashboard.totalDepartments)} Müdürlük`}
          color="slate"
          icon={<Building2 className="w-5 h-5" />}
          onClick={() => navigate('/locations')}
        />
        <StatCard
          title="Sayım Mutabakat Oranı"
          value={`%${dashboard.auditComplianceRate || 100}`}
          subtitle="Fiziksel barkod / QR doğrulama"
          color="emerald"
          icon={<ClipboardCheck className="w-5 h-5" />}
          onClick={() => navigate('/counting')}
        />
        <StatCard
          title="Kurumsal Teşkilat Birimleri"
          value={dashboard.totalDepartments}
          subtitle="Aktif müdürlük ve şeflik"
          color="blue"
          icon={<Users className="w-5 h-5" />}
          onClick={() => navigate('/departments')}
        />
      </div>

      {/* YÖNETİCİ ANALİTİK PANELİ: Yaşam Döngüsü & Yıllık Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Yaşam Döngüsü Durum Dağılımı */}
        <Card
          title="Varlık Yaşam Döngüsü Analizi"
          subtitle="Durum çubuklarına tıklayarak ilgili varlık listesini filtreleyebilirsiniz"
        >
          <div className="space-y-3.5 pt-1 relative">
            {(!dashboard.lifecycleDistribution || dashboard.lifecycleDistribution.length === 0) ? (
              <EmptyState
                title="Yaşam Döngüsü Verisi Bulunmuyor"
                description="Envanter kayıtları eklendikçe dağılım grafiği otomatik güncellenir."
              />
            ) : (
              <>
                <div className="w-full h-3 bg-subtle rounded-full overflow-hidden flex p-0.5 gap-0.5 border border-slate-200 dark:border-slate-700">
                  {dashboard.lifecycleDistribution.map((item, idx) => {
                    const pct = dashboard.totalAssets > 0 ? Math.max(2, Math.round((item.count / dashboard.totalAssets) * 100)) : 0;
                    const st = (item.status || '').toUpperCase();
                    const segColor = st.includes('KULLANIM')
                      ? 'bg-teal-600'
                      : st.includes('ZIMMET')
                      ? 'bg-sky-600'
                      : st.includes('BAKIM')
                      ? 'bg-amber-500'
                      : st.includes('HURDA') || st.includes('ZAYIAT')
                      ? 'bg-rose-600'
                      : 'bg-slate-500';
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => navigate(`/assets?status=${encodeURIComponent(item.status)}`)}
                        onMouseEnter={() => setHoveredLifecycleIdx(idx)}
                        onMouseLeave={() => setHoveredLifecycleIdx(null)}
                        onFocus={() => setHoveredLifecycleIdx(idx)}
                        onBlur={() => setHoveredLifecycleIdx(null)}
                        className={`${segColor} h-full first:rounded-l-full last:rounded-r-full transition-opacity duration-150 hover:opacity-85`}
                        style={{ width: `${pct}%` }}
                        title={`${item.status}: ${formatNumber(item.count)} adet (%${pct})`}
                        aria-label={`${item.status} filtresine git`}
                      />
                    );
                  })}
                </div>

                {/* Sabit Yükseklikli Özet Şeridi (hover sırasında satırların kaymasını engeller) */}
                <div
                  role="status"
                  className="h-8 px-3 rounded-lg bg-elevated border border-slate-200 dark:border-slate-700/80 text-xs flex items-center justify-between gap-3"
                >
                  {hoveredLifecycleIdx !== null && dashboard.lifecycleDistribution[hoveredLifecycleIdx] ? (
                    <>
                      <StatusBadge status={dashboard.lifecycleDistribution[hoveredLifecycleIdx].status} />
                      <div className="flex items-center gap-3 tabular-nums text-slate-700 dark:text-slate-200 font-medium">
                        <span>{formatNumber(dashboard.lifecycleDistribution[hoveredLifecycleIdx].count)} adet</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(dashboard.lifecycleDistribution[hoveredLifecycleIdx].totalValue)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                        Toplam {formatNumber(dashboard.totalAssets)} varlık — süzmek için durum seçin
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white font-mono tabular-nums shrink-0">
                        {formatCurrency(dashboard.totalEstimatedValue)}
                      </span>
                    </>
                  )}
                </div>

                <div className="space-y-2 pt-0.5 divide-y divide-slate-100 dark:divide-slate-800/70">
                  {dashboard.lifecycleDistribution.map((item, idx) => {
                    const pct = dashboard.totalAssets > 0 ? Math.round((item.count / dashboard.totalAssets) * 100) : 0;
                    const st = (item.status || '').toUpperCase();
                    const isLifecycleHovered = hoveredLifecycleIdx === idx;
                    const barColor = st.includes('KULLANIM')
                      ? 'bg-teal-600'
                      : st.includes('ZIMMET')
                      ? 'bg-sky-600'
                      : st.includes('BAKIM')
                      ? 'bg-amber-500'
                      : st.includes('HURDA') || st.includes('ZAYIAT')
                      ? 'bg-rose-600'
                      : 'bg-slate-500';
                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid="lifecycle-dist-row"
                        onClick={() => navigate(`/assets?status=${encodeURIComponent(item.status)}`)}
                        onMouseEnter={() => setHoveredLifecycleIdx(idx)}
                        onMouseLeave={() => setHoveredLifecycleIdx(null)}
                        className={`w-full text-left p-2.5 rounded-lg transition-colors space-y-1.5 ${
                          isLifecycleHovered
                            ? 'bg-subtle/90 ring-1 ring-inset ring-teal-500/35'
                            : 'hover:bg-subtle/80'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={item.status} />
                            <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                              {formatNumber(item.count)} adet
                            </span>
                          </div>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="px-1.5 py-0.5 rounded bg-subtle text-slate-600 dark:text-slate-300 font-mono text-[11px] font-medium">
                              %{pct}
                            </span>
                            <strong className="text-slate-900 dark:text-white font-mono">{formatCurrency(item.totalValue)}</strong>
                          </div>
                        </div>
                        <div className="w-full bg-subtle rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`${barColor} h-1.5 rounded-full transition-all duration-150`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </Card>

        {/* Yıllık Edinim ve Harcama Trendi */}
        <Card
          title="Yıllık Varlık Edinim ve Yatırım Trendi"
          subtitle="Kayıtlı edinim yıllarına göre demirbaş sayısı ve kümülatif yatırım tutarı"
        >
          <div className="space-y-2.5 pt-1 relative">
            {(!dashboard.acquisitionTrends || dashboard.acquisitionTrends.length === 0) ? (
              <EmptyState
                title="Yıllık Edinim Verisi Bulunmuyor"
                description="Edinim tarihi girilmiş varlıklar eklendikçe yıllık trend oluşacaktır."
              />
            ) : (
              <>
                {/* Sabit Yükseklikli Yatay Eksen & Hover Birim Değer Özeti (0px dikey kayma) */}
                <div className="h-6 flex items-center justify-between text-[10.5px] font-mono font-medium text-slate-600 dark:text-slate-300 border-b border-dashed border-slate-200 dark:border-slate-800 pb-1">
                  <span>YIL / DÖNEM</span>
                  {hoveredTrendIdx !== null && dashboard.acquisitionTrends[hoveredTrendIdx] ? (
                    <span className="tabular-nums text-slate-800 dark:text-slate-100 font-semibold">
                      {dashboard.acquisitionTrends[hoveredTrendIdx].year || 'Tanımsız'} Ort. Birim:{' '}
                      {formatCurrency(
                        dashboard.acquisitionTrends[hoveredTrendIdx].count > 0
                          ? Math.round(
                              dashboard.acquisitionTrends[hoveredTrendIdx].totalValue /
                                dashboard.acquisitionTrends[hoveredTrendIdx].count
                            )
                          : 0
                      )}
                    </span>
                  ) : (
                    <span>%0 — %50 — %100 YATIRIM PAYI</span>
                  )}
                </div>

                <div className="space-y-2">
                  {dashboard.acquisitionTrends.map((item, idx) => {
                    const maxVal = Math.max(...(dashboard.acquisitionTrends || []).map((t) => t.totalValue), 1);
                    const pct = Math.round((item.totalValue / maxVal) * 100);
                    const isHovered = hoveredTrendIdx === idx;
                    return (
                      <div
                        key={idx}
                        data-testid="trend-dist-row"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredTrendIdx(idx)}
                        onMouseLeave={() => setHoveredTrendIdx(null)}
                        onFocus={() => setHoveredTrendIdx(idx)}
                        onBlur={() => setHoveredTrendIdx(null)}
                        className={`relative p-2.5 rounded-lg border transition-colors space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                          isHovered
                            ? 'bg-elevated border-teal-500/50'
                            : 'bg-subtle/40 border-slate-200/70 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-teal-300 font-mono bg-sky-50 dark:bg-teal-950/50 border border-sky-200 dark:border-teal-800 px-2 py-0.5 rounded-md">
                              {item.year || 'Tanımsız'}
                            </span>
                            <span className="text-slate-700 dark:text-slate-300 font-medium tabular-nums">
                              {formatNumber(item.count)} varlık
                            </span>
                          </div>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">%{pct}</span>
                            <strong className="text-emerald-700 dark:text-emerald-400 font-mono">{formatCurrency(item.totalValue)}</strong>
                          </div>
                        </div>
                        <div className="relative w-full bg-subtle rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-sky-600 dark:bg-teal-500 h-1.5 rounded-full transition-all duration-150"
                            style={{ width: `${Math.max(6, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* Kompakt, Öncelik Sıralı Veri Kalitesi ve Uyarılar Bölümü */}
      <div id="dashboard-alerts-section">
        <Card
          title="Veri Kalitesi ve Öncelikli Sistem Uyarıları"
          subtitle="Kritik süreç engelleri, garanti takibi ve envanter kayıt bütünlüğü kontrolleri"
          action={
            <div className="flex items-center gap-2">
              {canViewDataQuality && dataQuality && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[11px] font-bold tabular-nums">
                  <BarChart3 className="w-3.5 h-3.5" />
                  Kalite Skoru: %{Math.round(dataQuality.qualityScore)}
                </span>
              )}
              <button
                type="button"
                onClick={() => navigate('/reports')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline flex items-center gap-1"
              >
                Detaylı Rapor <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          }
        >
          {isLoadingQuality && canViewDataQuality ? (
            <div className="space-y-2 py-2 animate-pulse">
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg" />
            </div>
          ) : priorityAlerts.length === 0 ? (
            <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Kritik uyarı veya veri kalitesi anomalisi tespit edilmedi.
              </span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {priorityAlerts.slice(0, 6).map((alert) => {
                const badgeStyle =
                  alert.level === 'KRITIK'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                    : alert.level === 'UYARI'
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                    : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';
                const IconComp =
                  alert.level === 'KRITIK'
                    ? AlertOctagon
                    : alert.level === 'UYARI'
                    ? AlertTriangle
                    : Info;
                return (
                  <div
                    key={alert.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 mt-0.5 ${badgeStyle}`}
                      >
                        <IconComp className="w-3 h-3" />
                        {alert.level === 'KRITIK' ? 'KRİTİK' : alert.level === 'UYARI' ? 'UYARI' : 'BİLGİ'}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {alert.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {alert.detail}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {alert.countText && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold tabular-nums">
                          {alert.countText}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={alert.onAction}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-700 dark:text-slate-200 font-semibold transition-colors"
                      >
                        {alert.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Kurumsal Müdürlükler Özeti */}
      <Card
        title="Kurumsal Müdürlükler Varlık Dağılımı"
        subtitle="Müdürlük bazında toplam, aktif, depodaki ve bakımdaki varlık sayıları"
        action={
          <div className="w-full sm:w-64">
            <SearchInput
              value={deptSearch}
              onChange={setDeptSearch}
              placeholder="Müdürlük ara..."
            />
          </div>
        }
      >
        <div
          tabIndex={0}
          aria-label="Müdürlük bazlı özet tablosu"
          className="overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-200/80 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-4 bg-slate-50">Kod</th>
                <th className="py-2.5 px-4 bg-slate-50">Müdürlük Adı</th>
                <th className="py-2.5 px-4 bg-slate-50">Birim Yöneticisi</th>
                <th className="py-2.5 px-3 bg-slate-50 text-center">Toplam</th>
                <th className="py-2.5 px-3 bg-slate-50 text-center">Aktif</th>
                <th className="py-2.5 px-3 bg-slate-50 text-center">Depoda</th>
                <th className="py-2.5 px-3 bg-slate-50 text-center">Bakımda</th>
                <th className="py-2.5 px-4 bg-slate-50 text-right">Toplam Değer</th>
                <th className="py-2.5 px-4 bg-slate-50 text-center">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredDepts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Aramanızla eşleşen müdürlük bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredDepts.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono font-medium text-gebze-navy">
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">{d.code}</span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{d.name}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {d.managerName || <span className="text-slate-400 italic">Müdür Atanmamış</span>}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-900">{d.totalCount}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-block min-w-6 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-xs border border-emerald-200">
                        {d.activeCount}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-block min-w-6 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-xs border border-blue-200">
                        {d.storageCount}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-block min-w-6 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-xs border border-amber-200">
                        {d.maintenanceCount}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-medium text-slate-900">
                      {formatCurrency(d.totalValue)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => navigate(`/departments?highlight=${d.id}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-gebze-navy hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded transition-colors"
                      >
                        İncele
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* İki Kolonlu Alt Bölüm: Binalar Dağılımı & En Çok Varlık Bulunan Odalar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 12 Bina Dağılımı */}
        <Card
          title="Hizmet Binaları ve Tesis Dağılımı"
          subtitle="Belediye ana hizmet binaları, ek hizmet birimleri ve şantiyeler"
          action={
            <button
              type="button"
              onClick={() => navigate('/locations')}
              className="text-xs font-semibold text-gebze-navy hover:underline flex items-center gap-1"
            >
              Tüm Odaları Gör <ArrowRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div
            tabIndex={0}
            aria-label="Hizmet binaları ve tesis dağılımı tablosu"
            className="overflow-x-auto max-h-[300px] overflow-y-auto border border-slate-200/80 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-2 px-3 bg-slate-50">Bina Adı</th>
                  <th className="py-2 px-3 bg-slate-50">Tür</th>
                  <th className="py-2 px-3 bg-slate-50 text-right">Oda Sayısı</th>
                  <th className="py-2 px-3 bg-slate-50 text-right">Demirbaş</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
                {(dashboard.buildingsDistribution || []).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-semibold text-slate-900">{b.name}</td>
                    <td className="py-2 px-3 text-slate-500">{b.type}</td>
                    <td className="py-2 px-3 text-right text-slate-600">{b.roomCount}</td>
                    <td className="py-2 px-3 text-right font-bold text-gebze-navy">{b.assetCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* En Çok Varlık Bulunan Odalar */}
        <Card
          title="En Çok Demirbaş Bulunan Odalar"
          subtitle="Oda detaylarını ve içindeki demirbaşları görmek için tıklayın"
        >
          <div
            tabIndex={0}
            aria-label="En çok demirbaş bulunan odalar tablosu"
            className="overflow-x-auto max-h-[300px] overflow-y-auto border border-slate-200/80 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-2 px-3 bg-slate-50">Oda / Birim</th>
                  <th className="py-2 px-3 bg-slate-50">Bina</th>
                  <th className="py-2 px-3 bg-slate-50">Tür</th>
                  <th className="py-2 px-3 bg-slate-50 text-right">Demirbaş</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
                {(dashboard.topRooms || []).map((r) => (
                  <tr
                    key={r.roomId}
                    onClick={() => setSelectedRoomId(r.roomId)}
                    className="hover:bg-blue-50/60 cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-3">
                      <span className="font-semibold text-slate-900">Oda {r.roomNumber}</span>
                      <span className="text-slate-500 ml-1.5">&mdash; {r.roomName}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.buildingName}</td>
                    <td className="py-2 px-3">
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px] text-slate-600">
                        {r.roomType}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span className="font-bold text-gebze-navy bg-blue-50 px-2 py-0.5 rounded">
                        {r.assetCount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Ana Varlık Kategorileri Grid */}
      <Card
        title="Ana Varlık Kategorileri"
        subtitle="Belediye demirbaş envanterinin kategorik dağılımı"
        action={
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="text-xs font-semibold text-gebze-navy hover:underline flex items-center gap-1"
          >
            Tüm Kategoriler <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-3">
          {(dashboard.byCategory || []).map((c, i) => (
            <div
              key={i}
              onClick={() => navigate(`/categories?category=${encodeURIComponent(c.name)}`)}
              className="p-3 rounded-lg border border-slate-200/80 bg-slate-50/50 hover:bg-blue-50/60 hover:border-blue-200 cursor-pointer transition-all text-center group"
            >
              <div className="w-8 h-8 mx-auto rounded-full bg-white shadow-xs border border-slate-200 flex items-center justify-center text-sm group-hover:scale-110 transition-transform">
                🏷️
              </div>
              <p className="text-xs font-semibold text-slate-800 mt-2 truncate" title={c.name}>
                {c.name}
              </p>
              <p className="text-[11px] font-bold text-gebze-navy mt-0.5">
                {c.count} demirbaş
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Son Varlık Hareketleri */}
      <Card
        title="Son Varlık Hareketleri ve Transferler"
        subtitle="Zimmet, bakım, yerleşke transferi ve durum değişikliklerinin son akışı"
        action={
          <button
            type="button"
            onClick={() => navigate('/movements')}
            className="text-xs font-semibold text-gebze-navy hover:underline flex items-center gap-1"
          >
            Tüm Hareketler <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        <div
          tabIndex={0}
          aria-label="Son varlık hareketleri tablosu"
          className="overflow-x-auto max-h-[300px] overflow-y-auto border border-slate-200/80 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-4 bg-slate-50">Tarih</th>
                <th className="py-2.5 px-4 bg-slate-50">Demirbaş</th>
                <th className="py-2.5 px-4 bg-slate-50">İşlem Türü</th>
                <th className="py-2.5 px-4 bg-slate-50">Hareket Yönü</th>
                <th className="py-2.5 px-4 bg-slate-50">İşlemi Yapan</th>
                <th className="py-2.5 px-4 bg-slate-50">Not</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 text-xs">
              {(dashboard.recentMovements || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Henüz kayıtlı hareket bulunmuyor.
                  </td>
                </tr>
              ) : (
                dashboard.recentMovements.slice(0, 8).map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(m.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono text-gebze-navy font-semibold">{m.assetCode}</span>
                      <p className="text-slate-600 font-medium">{m.assetName}</p>
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusBadge status={m.typeLabel || m.type} />
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-slate-500">{m.fromLocation || 'Depo / Başlangıç'}</span>
                      <span className="mx-1 text-slate-400">&rarr;</span>
                      <span className="font-semibold text-slate-800">{m.toLocation}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{m.performedBy}</td>
                    <td className="py-2.5 px-4 text-slate-500 italic max-w-xs truncate">
                      {m.note || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Oda Detay Modalı (En Çok Demirbaş Bulunan Odadan veya Tıklanan Odadan Açılır) */}
      <Modal
        isOpen={selectedRoomId != null}
        onClose={() => setSelectedRoomId(null)}
        title={selectedRoom ? `Oda ${selectedRoom.roomNumber} — ${selectedRoom.name}` : 'Oda Detayları'}
        subtitle={selectedRoom ? `${selectedRoom.buildingName || ''} > ${selectedRoom.floorName || ''}` : ''}
        maxWidth="2xl"
      >
        {selectedRoom && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg text-xs">
              <div>
                <span className="text-slate-500">Oda Türü:</span>
                <p className="font-semibold text-slate-800">{selectedRoom.roomType}</p>
              </div>
              <div>
                <span className="text-slate-500">Müdürlük:</span>
                <p className="font-semibold text-slate-800">{selectedRoom.departmentName || '-'}</p>
              </div>
              <div>
                <span className="text-slate-500">Sorumlu Personel:</span>
                <p className="font-semibold text-slate-800">{selectedRoom.responsiblePerson || 'Atanmamış'}</p>
              </div>
              <div>
                <span className="text-slate-500">Kapasite:</span>
                <p className="font-semibold text-slate-800">{selectedRoom.capacity || 4} Kişi</p>
              </div>
              <div>
                <span className="text-slate-500">QR Kod:</span>
                <p className="font-mono font-semibold text-slate-800">{selectedRoom.qrCode || '-'}</p>
              </div>
              <div>
                <span className="text-slate-500">Varlık Sayısı:</span>
                <p className="font-bold text-gebze-navy">{selectedRoom.assetCount || roomAssets.length}</p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">
                Bu Odada Bulunan Demirbaşlar ({roomAssets.length})
              </h4>
              <div
                tabIndex={0}
                aria-label="Odada bulunan demirbaşlar tablosu"
                className="max-h-60 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold uppercase sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Kod</th>
                      <th className="py-2 px-3">Varlık Adı</th>
                      <th className="py-2 px-3">Kategori</th>
                      <th className="py-2 px-3">Zimmetli</th>
                      <th className="py-2 px-3">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {roomAssets.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          Bu odada kayıtlı demirbaş bulunmuyor.
                        </td>
                      </tr>
                    ) : (
                      roomAssets.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-semibold text-gebze-navy">{a.code}</td>
                          <td className="py-2 px-3 font-medium text-slate-900">{a.name}</td>
                          <td className="py-2 px-3 text-slate-500">{a.category || '-'}</td>
                          <td className="py-2 px-3 text-slate-600">{a.assignee || 'Depoda'}</td>
                          <td className="py-2 px-3">
                            <StatusBadge status={a.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
