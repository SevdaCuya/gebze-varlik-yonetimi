import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { maintenanceService } from '../../services/maintenanceService';
import { urbanCbsService, SlaContractItem, PmScheduleItem } from '../../services/urbanCbsService';
import { MaintenanceRecord } from '../../types/maintenance';
import { MaintenanceFormModal } from './MaintenanceFormModal';
import { MaintenanceCompleteModal } from './MaintenanceCompleteModal';
import { MaintenanceWorkOrderModal } from './MaintenanceWorkOrderModal';
import { CreateApprovalModal } from '../approvals/CreateApprovalModal';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';
import { DataTable } from '../../components/common/DataTable';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/Badge';
import { SplitPane } from '../../components/common/SplitPane';
import type { ContextMenuItem } from '../../components/common/ContextMenu';
import { buildCsvFromRecords, type ActiveFilterChip } from '../../components/common/dataTableUtils';
import { formatCurrency } from '../../components/common/formatters';
import {
  Wrench,
  Search,
  Plus,
  CheckCircle2,
  RefreshCw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Printer,
  TrendingUp,
  AlertTriangle,
  Calendar,
  ShieldCheck,
  FileText,
  Flame,
} from 'lucide-react';

type MaintTab = 'workOrders' | 'costSummary' | 'periodicSchedules' | 'slaContracts';

export const MaintenancesView: React.FC = () => {
  const { canWrite } = useAuth();
  const { isPreviewOpen, setPreviewOpen } = useWorkspace();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<MaintTab>('workOrders');
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'COMPLETED'>('ALL');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'startedAt', desc: true }]);

  // Modals & Preview
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCompleteOpen, setIsCompleteOpen] = useState(false);
  const [selectedRecordForComplete, setSelectedRecordForComplete] = useState<MaintenanceRecord | null>(null);
  const [previewRecord, setPreviewRecord] = useState<MaintenanceRecord | null>(null);
  const [workOrderId, setWorkOrderId] = useState<number | null>(null);
  const [isWorkOrderOpen, setIsWorkOrderOpen] = useState(false);

  // Approval Modal for Disposal Candidate
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [selectedAssetForApproval, setSelectedAssetForApproval] = useState<{ id: number; code: string; name: string } | null>(null);

  // Queries
  const {
    data: recordsData,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['maintenances'],
    queryFn: () => maintenanceService.getAll({ size: 100 }),
  });

  const { data: costSummaries = [], isLoading: isLoadingCosts, refetch: refetchCosts } = useQuery({
    queryKey: ['maintenance-cost-summary'],
    queryFn: () => maintenanceService.getCostSummaries(),
    enabled: activeTab === 'costSummary',
  });

  const { data: slaContracts = [], isLoading: isLoadingSla, refetch: refetchSla } = useQuery<SlaContractItem[]>({
    queryKey: ['maintenance-sla-contracts'],
    queryFn: urbanCbsService.getSlaContracts,
  });

  const { data: pmSchedules = [], isLoading: isLoadingPm } = useQuery<PmScheduleItem[]>({
    queryKey: ['maintenance-pm-schedules'],
    queryFn: urbanCbsService.getPmSchedules,
  });

  const { data: workOrderData, isLoading: isLoadingWorkOrder } = useQuery({
    queryKey: ['work-order', workOrderId],
    queryFn: () => (workOrderId ? maintenanceService.getWorkOrder(workOrderId) : Promise.resolve(null)),
    enabled: workOrderId != null,
  });

  const handleOpenWorkOrder = (id: number) => {
    setWorkOrderId(id);
    setIsWorkOrderOpen(true);
  };
  const records = useMemo(() => recordsData?.items || [], [recordsData]);

  // KPI calculations
  const kpis = useMemo(() => {
    const total = records.length;
    const open = records.filter((r) => r.status === 'ACIK' || r.status === 'DEVAM_EDIYOR').length;
    const completed = records.filter((r) => r.status === 'TAMAMLANDI').length;
    const totalCost = records.reduce((acc, r) => acc + (r.cost || 0), 0);
    return { total, open, completed, totalCost };
  }, [records]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return records.filter((item) => {
      const isCompleted = item.status === 'TAMAMLANDI';
      if (statusFilter === 'OPEN' && isCompleted) return false;
      if (statusFilter === 'COMPLETED' && !isCompleted) return false;

      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        item.orderNo?.toLowerCase().includes(q) ||
        item.assetCode?.toLowerCase().includes(q) ||
        item.assetName?.toLowerCase().includes(q) ||
        item.vendorOrTechnician?.toLowerCase().includes(q) ||
        item.issueDescription?.toLowerCase().includes(q)
      );
    });
  }, [records, statusFilter, globalFilter]);

  // Cost summaries filtering
  const filteredCostSummaries = useMemo(() => {
    if (!globalFilter) return costSummaries;
    const q = globalFilter.toLowerCase();
    return costSummaries.filter(
      (c) =>
        c.assetCode.toLowerCase().includes(q) ||
        c.assetName.toLowerCase().includes(q) ||
        (c.brandModel && c.brandModel.toLowerCase().includes(q)) ||
        (c.departmentName && c.departmentName.toLowerCase().includes(q))
    );
  }, [costSummaries, globalFilter]);

  // Columns definition
  const columns = useMemo<ColumnDef<MaintenanceRecord>[]>(
    () => [
      {
        accessorKey: 'orderNo',
        header: 'İş Emri No',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
            {row.original.orderNo}
          </span>
        ),
      },
      {
        accessorKey: 'assetCode',
        header: 'Demirbaş',
        cell: ({ row }) => (
          <div>
            <div className="font-mono text-xs font-semibold text-slate-800">{row.original.assetCode}</div>
            <div className="text-xs text-slate-500 line-clamp-1">{row.original.assetName}</div>
          </div>
        ),
      },
      {
        accessorKey: 'maintenanceType',
        header: 'Bakım Türü',
        cell: ({ row }) => (
          <span className="text-xs font-medium text-slate-700">
            {row.original.maintenanceType}
          </span>
        ),
      },
      {
        accessorKey: 'priority',
        header: 'Öncelik',
        cell: ({ row }) => {
          const p = row.original.priority;
          let badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';
          if (p === 'ACIL') badgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
          else if (p === 'YUKSEK') badgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          else if (p === 'NORMAL') badgeClass = 'bg-blue-50 text-blue-700 border-blue-200';

          return (
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${badgeClass}`}>
              {p}
            </span>
          );
        },
      },
      {
        accessorKey: 'vendorOrTechnician',
        header: 'Servis / Teknisyen',
        cell: ({ row }) => (
          <span className="text-xs text-slate-600">
            {row.original.vendorOrTechnician || 'Dahili Ekip'}
          </span>
        ),
      },
      {
        accessorKey: 'cost',
        header: ({ column }) => (
          <div
            className="flex items-center gap-1 cursor-pointer select-none"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            <span>Maliyet (TL)</span>
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          </div>
        ),
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-slate-900 font-mono">
            {row.original.cost != null ? formatCurrency(row.original.cost) : '₺0,00'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Durum',
        cell: ({ row }) => (
          <StatusBadge status={row.original.status} />
        ),
      },
      {
        accessorKey: 'startedAt',
        header: ({ column }) => (
          <div
            className="flex items-center gap-1 cursor-pointer select-none"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            <span>Başlangıç</span>
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </div>
        ),
        cell: ({ row }) => (
          <span className="text-xs text-slate-500 font-mono">{row.original.startedAt}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Eylemler</div>,
        cell: ({ row }) => {
          const item = row.original;
          const isDone = item.status === 'TAMAMLANDI';
          return (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                data-work-order-id={item.id}
                onClick={() => handleOpenWorkOrder(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors"
                title="İş Emri Formu & Yazdır"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                İş Emri
              </button>

              {canWrite && !isDone ? (
                <button
                  type="button"
                  data-comp-maint-id={item.id}
                  onClick={() => {
                    setSelectedRecordForComplete(item);
                    setIsCompleteOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                  title="Bakımı Tamamla"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Tamamla
                </button>
              ) : (
                <span className="text-xs text-slate-400 italic">
                  {item.completedAt ? `Bitiş: ${item.completedAt}` : 'Tamamlandı'}
                </span>
              )}
            </div>
          );
        },
      },
    ],
    [canWrite]
  );

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (globalFilter) {
      chips.push({ key: 'q', label: 'Arama', value: globalFilter, onRemove: () => setGlobalFilter('') });
    }
    if (statusFilter !== 'ALL') {
      chips.push({
        key: 'status',
        label: 'Durum',
        value: statusFilter === 'OPEN' ? 'Açık Bakımlar' : 'Tamamlananlar',
        onRemove: () => setStatusFilter('ALL'),
      });
    }
    return chips;
  }, [globalFilter, statusFilter]);

  const handleExportCsv = () => {
    const csv = buildCsvFromRecords(
      filteredData.map((m) => ({
        isEmriNo: m.orderNo,
        varlikKodu: m.assetCode,
        varlikAdi: m.assetName,
        tur: m.maintenanceType,
        oncelik: m.priority,
        servis: m.vendorOrTechnician || 'Dahili Ekip',
        maliyet: m.cost ?? 0,
        durum: m.status,
        baslangic: m.startedAt,
      }))
    );
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gebze-bakim-is-emirleri.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bakım, Onarım ve Teknik Servis Yönetimi"
        description="İş emirleri takibi, kümülatif bakım maliyet birikimi, %50+ eşikli hurda adaylığı tespiti ve periyodik sözleşmeler."
        icon={<Wrench className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                refetch();
                if (activeTab === 'costSummary') refetchCosts();
              }}
              disabled={isRefetching}
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-teal-600 hover:bg-subtle border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
              title="Yenile"
              aria-label="Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            </button>

            {canWrite && (
              <button
                type="button"
                data-action="new-maintenance"
                onClick={() => setIsFormOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Yeni Bakım Talebi Aç
              </button>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('workOrders')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'workOrders'
              ? 'border-amber-600 text-amber-700 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          İş Emirleri & Bakım Kayıtları ({records.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('costSummary')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'costSummary'
              ? 'border-amber-600 text-amber-700 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Maliyet Birikimi & Hurda Adayları (%50+ Eşik)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('periodicSchedules')}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'periodicSchedules'
              ? 'border-amber-600 text-amber-700 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Periyodik Bakım Takvimi ({pmSchedules.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('slaContracts');
            refetchSla();
          }}
          className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'slaContracts'
              ? 'border-amber-600 text-amber-700 bg-amber-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Sözleşmeli Firma SLA & Duruş Süresi ({slaContracts.length})
        </button>
      </div>

      {/* TAB 1: WORK ORDERS */}
      {activeTab === 'workOrders' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-blue-600 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Toplam İş Emri</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{kpis.total}</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
              <div className="text-xs font-semibold text-amber-600 uppercase tracking-wider">Açık / Devam Eden</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{kpis.open}</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
              <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Tamamlanan Bakımlar</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{kpis.completed}</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-slate-400 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Toplam Harcama</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(kpis.totalCost)}</div>
            </div>
          </div>

          {/* Filters and Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                id="maint-search"
                data-search-input="true"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="İş emri no, demirbaş, servis veya açıklama ara..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    statusFilter === 'ALL' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Tümü
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('OPEN')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    statusFilter === 'OPEN' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Açık Bakımlar
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('COMPLETED')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    statusFilter === 'COMPLETED' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Tamamlananlar
                </button>
              </div>
            </div>
          </div>

          {/* Ana / Detay Bölünmüş Çalışma Paneli */}
          <SplitPane
            paneId="maintenances"
            isRightOpen={isPreviewOpen}
            onCloseRight={() => setPreviewOpen(false)}
            rightTitle={previewRecord ? `İş Emri ${previewRecord.orderNo}` : 'Bakım Önizleme'}
            left={
              <DataTable<MaintenanceRecord>
                tableId="maintenances"
                data={filteredData}
                columns={columns}
                isLoading={isLoading}
                isFetching={isRefetching}
                error={error as Error | null}
                onRetry={() => refetch()}
                emptyTitle="Bakım İş Emri Bulunamadı"
                emptyDescription="Filtrelere uygun bakım iş emri bulunamadı."
                sorting={sorting}
                onSortingChange={setSorting}
                pageSize={15}
                getRowId={(r) => String(r.id)}
                onExportCsv={handleExportCsv}
                csvExportFileName="gebze-bakim-is-emirleri.csv"
                activeFilters={activeFilters}
                onClearAllFilters={() => {
                  setGlobalFilter('');
                  setStatusFilter('ALL');
                }}
                currentFilterState={{ q: globalFilter, status: statusFilter }}
                onApplySavedFilter={(f) => {
                  setGlobalFilter(f.q || '');
                  setStatusFilter((f.status as 'ALL' | 'OPEN' | 'COMPLETED') || 'ALL');
                }}
                activeRowId={previewRecord ? String(previewRecord.id) : null}
                onRowClick={(m) => {
                  setPreviewRecord(m);
                  setPreviewOpen(true);
                }}
                onRowDoubleClick={(m) => handleOpenWorkOrder(m.id)}
                getRowContextMenuItems={(m): ContextMenuItem[] => [
                  {
                    id: 'open-wo',
                    label: 'İş Emri Fişini Aç',
                    shortcut: 'Enter',
                    icon: <Printer className="w-3.5 h-3.5" />,
                    onSelect: () => handleOpenWorkOrder(m.id),
                  },
                  {
                    id: 'open-asset',
                    label: 'Varlık Detayına Git',
                    icon: <FileText className="w-3.5 h-3.5" />,
                    onSelect: () => navigate(`/assets/${m.assetId}`),
                  },
                  {
                    id: 'complete-wo',
                    label: 'Bakımı Tamamla',
                    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                    disabled: !canWrite || m.status === 'TAMAMLANDI',
                    disabledReason: !canWrite ? 'Yazma yetkiniz yok' : 'İş emri zaten tamamlanmış',
                    onSelect: () => {
                      setSelectedRecordForComplete(m);
                      setIsCompleteOpen(true);
                    },
                  },
                ]}
              />
            }
            right={
              (() => {
                const active = previewRecord || filteredData[0] || null;
                if (!active) {
                  return (
                    <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      Önizlemek için listeden bir bakım kaydı seçin.
                    </div>
                  );
                }
                const isDone = active.status === 'TAMAMLANDI';
                return (
                  <div className="space-y-3 text-xs">
                    <div className="space-y-1 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-subtle border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                          {active.orderNo}
                        </span>
                        <StatusBadge status={active.status} />
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {active.assetName}
                      </h3>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {active.assetCode} • {active.maintenanceType}
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 text-[11.5px]">
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Öncelik</dt>
                        <dd className="font-semibold text-slate-800 dark:text-slate-200">{active.priority}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Maliyet</dt>
                        <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {active.cost != null ? formatCurrency(active.cost) : '₺0,00'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Servis / Ekip</dt>
                        <dd className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {active.vendorOrTechnician || 'Dahili Ekip'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Başlangıç</dt>
                        <dd className="font-mono text-slate-700 dark:text-slate-300">{active.startedAt}</dd>
                      </div>
                    </dl>

                    {active.issueDescription && (
                      <div className="text-[11.5px]">
                        <div className="text-slate-500 dark:text-slate-400">Arıza / İş Açıklaması</div>
                        <p className="text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-wrap">
                          {active.issueDescription}
                        </p>
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenWorkOrder(active.id)}
                        className="flex-1 min-w-[110px] px-2.5 py-1.5 rounded-md bg-brand-900 hover:bg-brand-800 text-white font-semibold transition-colors"
                      >
                        İş Emri Fişi
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/assets/${active.assetId}`)}
                        className="px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium border border-slate-200 dark:border-slate-700 transition-colors"
                      >
                        Varlık Kartı
                      </button>
                      {canWrite && !isDone && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRecordForComplete(active);
                            setIsCompleteOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors"
                        >
                          Tamamla
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()
            }
          />
        </div>
      )}

      {/* TAB 2: COST SUMMARY & SCRAP CANDIDATES */}
      {activeTab === 'costSummary' && (
        <div className="space-y-6">
          {/* Info Card */}
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-sm block">Bakım Maliyet Birikimi ve Hurda Adaylığı Kriteri</span>
                <span>
                  Toplam bakım masrafı kayıtlı tahmini değerinin <strong>%50'sini aşan</strong> veya kalıcı arıza nedeniyle servise çekilen demirbaşlar otomatik olarak <strong>Hurdaya Ayırma Adayı</strong> olarak etiketlenir.
                </span>
              </div>
            </div>
            <span className="shrink-0 px-3 py-1 bg-amber-200/80 font-bold rounded-lg font-mono">
              Eşik: %50
            </span>
          </div>

          {/* Search */}
          <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Varlık kodu, adı veya birim ara..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Cost Summary Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {isLoadingCosts ? (
              <div className="p-12 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-amber-600 mb-2" />
                <span>Maliyet birikimi analizi hesaplanıyor...</span>
              </div>
            ) : filteredCostSummaries.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                Kayıtlı bakım harcaması bulunan demirbaş bulunamadı.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Varlık / Model</th>
                      <th className="px-4 py-3">Müdürlük & Kategori</th>
                      <th className="px-4 py-3">Kayıtlı Değer (TL)</th>
                      <th className="px-4 py-3">Toplam Bakım Harcaması</th>
                      <th className="px-4 py-3">Maliyet / Değer Oranı</th>
                      <th className="px-4 py-3">Hurda Durumu</th>
                      <th className="px-4 py-3 text-right">Dört Göz Talebi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCostSummaries.map((item) => {
                      const isHighCost = item.isScrapCandidate || item.costToValueRatio >= 50;
                      return (
                        <tr key={item.assetId} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {item.assetCode}
                            </span>
                            <div className="font-semibold text-slate-900 mt-1">{item.assetName}</div>
                            {item.brandModel && (
                              <div className="text-[11px] text-slate-500">{item.brandModel}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800">{item.departmentName || '-'}</div>
                            <div className="text-[11px] text-slate-500">{item.categoryName || '-'}</div>
                          </td>
                          <td className="px-4 py-3 font-mono font-medium text-slate-800">
                            {formatCurrency(item.estimatedValue)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono font-bold text-amber-900">
                              {formatCurrency(item.totalMaintenanceCost)}
                            </span>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {item.maintenanceCount} servis kaydı
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-20 bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                                <div
                                  className={`h-full ${
                                    item.costToValueRatio >= 50
                                      ? 'bg-rose-500'
                                      : item.costToValueRatio >= 25
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.min(item.costToValueRatio, 100)}%` }}
                                />
                              </div>
                              <span className="font-mono font-bold text-xs">
                                %{item.costToValueRatio}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {isHighCost ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-rose-50 text-rose-700 border border-rose-200">
                                <Flame className="w-3.5 h-3.5 text-rose-600" />
                                Hurda Adayı
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3" />
                                Ekonomik Sınırda
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canWrite && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAssetForApproval({
                                    id: item.assetId,
                                    code: item.assetCode,
                                    name: item.assetName,
                                  });
                                  setIsApprovalModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-2xs transition-colors"
                                title="Kayıttan Düşme / Hurda Talebi Oluştur"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                Hurda Talebi Aç
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PERIODIC SCHEDULES & CONTRACTS */}
      {activeTab === 'periodicSchedules' && (
        <div className="space-y-6">
          {/* Info Card */}
          <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-blue-950">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-100 text-blue-800 rounded-xl shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-sm block">Gebze Belediyesi Kurumsal Periyodik Bakım Programı</span>
                <span>
                  Kamu binaları asansörleri, trafolar, jeneratörler, iş makineleri ve lisans anlaşmalarının periyodik bakım aralıkları yasal mevzuat uyarınca denetlenmektedir.
                </span>
              </div>
            </div>
            <span className="shrink-0 px-3 py-1 bg-blue-200/80 font-bold rounded-lg font-mono">
              {pmSchedules.length} Aktif Program (Oracle DB)
            </span>
          </div>

          {/* Cards Grid */}
          {isLoadingPm ? (
            <div className="p-8 text-center text-xs text-slate-400">Periyodik bakım şablonları yükleniyor...</div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pmSchedules.map((sch) => {
              const isUrgent = sch.daysRemaining <= 7;
              return (
                <div
                  key={sch.id}
                  className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {sch.scheduleCode} • {sch.triggerType}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${
                          sch.priority === 'KRITIK'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : sch.priority === 'NORMAL'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {sch.priority}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                      {sch.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 mb-3">
                      {sch.standard}
                    </p>

                    <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl mb-4">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Kategori:</span>
                        <span className="font-medium text-slate-800">{sch.category}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Sıklık:</span>
                        <span className="font-medium text-slate-800">{sch.frequency}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Firma / Servis:</span>
                        <span className="font-medium text-slate-800 line-clamp-1">{sch.vendor}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Birim:</span>
                        <span className="font-medium text-slate-800">{sch.department}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-400">Sonraki Muayene:</div>
                        <div className="font-mono font-bold text-slate-900">{sch.nextDue}</div>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg ${
                          isUrgent ? 'bg-rose-100 text-rose-800 animate-pulse' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {sch.daysRemaining} gün kaldı
                      </span>
                    </div>

                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => setIsFormOpen(true)}
                        className="w-full mt-3 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition-colors"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        İş Emri Aç
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* TAB 4: VENDOR SLA & DOWNTIME TRACKING */}
      {activeTab === 'slaContracts' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-teal-600 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Aktif SLA Sözleşmesi</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{slaContracts.length} Firma</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Ortalama SLA Uyum Oranı</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                %
                {slaContracts.length
                  ? (slaContracts.reduce((s, c) => s + (c.complianceRate || 0), 0) / slaContracts.length).toFixed(1)
                  : '98.5'}
              </div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Ort. Duruş Süresi (Downtime)</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">
                {slaContracts.length
                  ? (slaContracts.reduce((s, c) => s + (c.avgDowntimeHours || 0), 0) / slaContracts.length).toFixed(1)
                  : '3.2'}{' '}
                Saat
              </div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-blue-600 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 uppercase">Yıllık SLA Sözleşme Bütçesi</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(slaContracts.reduce((s, c) => s + (c.annualCost || 0), 0))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {isLoadingSla ? (
              <div className="p-10 text-center text-slate-500 text-xs">SLA sözleşmeleri yükleniyor...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Sözleşme No</th>
                      <th className="px-4 py-3">Yüklenici Firma</th>
                      <th className="px-4 py-3">Kapsam / Kategori</th>
                      <th className="px-4 py-3">Müdahale / Çözüm SLA</th>
                      <th className="px-4 py-3">Ort. Duruş Süresi (Downtime)</th>
                      <th className="px-4 py-3">SLA Uyum (%)</th>
                      <th className="px-4 py-3">Yıllık Bedel</th>
                      <th className="px-4 py-3">Bitiş Tarihi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {slaContracts.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono font-bold text-teal-800">{c.contractNo}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{c.vendorName}</td>
                        <td className="px-4 py-3">{c.scopeCategory}</td>
                        <td className="px-4 py-3 font-mono">
                          <span className="text-blue-700 font-bold">{c.slaResponseHours}s</span> müdahale /{' '}
                          <span className="text-slate-800 font-bold">{c.slaResolutionHours}s</span> çözüm
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-amber-700">{c.avgDowntimeHours} Saat</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            %{c.complianceRate}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                          {formatCurrency(c.annualCost)}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600">{c.validUntil}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <MaintenanceFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => refetch()}
      />

      <MaintenanceCompleteModal
        record={selectedRecordForComplete}
        isOpen={isCompleteOpen}
        onClose={() => {
          setIsCompleteOpen(false);
          setSelectedRecordForComplete(null);
        }}
        onSuccess={() => refetch()}
      />

      <MaintenanceWorkOrderModal
        isOpen={isWorkOrderOpen}
        onClose={() => {
          setIsWorkOrderOpen(false);
          setWorkOrderId(null);
        }}
        workOrder={workOrderData || null}
        isLoading={isLoadingWorkOrder}
      />

      {/* Disposal Request Modal from Cost Candidates */}
      <CreateApprovalModal
        isOpen={isApprovalModalOpen}
        onClose={() => {
          setIsApprovalModalOpen(false);
          setSelectedAssetForApproval(null);
        }}
        targetAsset={selectedAssetForApproval}
      />
    </div>
  );
};

export default MaintenancesView;
