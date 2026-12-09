import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { assignmentService } from '../../services/assignmentService';
import { AssetAssignment } from '../../types/assignment';
import { AssignmentFormModal } from './AssignmentFormModal';
import { AssignmentReturnModal } from './AssignmentReturnModal';
import { AssignmentSlipModal } from './AssignmentSlipModal';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';
import { useToast } from '../../context/ToastContext';
import { DataTable } from '../../components/common/DataTable';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/Badge';
import { SplitPane } from '../../components/common/SplitPane';
import type { ContextMenuItem } from '../../components/common/ContextMenu';
import { buildCsvFromRecords, type ActiveFilterChip } from '../../components/common/dataTableUtils';
import {
  FileCheck,
  Search,
  Plus,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  UserCheck,
  Check,
  AlertCircle,
} from 'lucide-react';

export const AssignmentsView: React.FC = () => {
  const { user, canWrite } = useAuth();
  const { isPreviewOpen, setPreviewOpen } = useWorkspace();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AKTIF' | 'IADE_EDILDI'>('ALL');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'assignedAt', desc: true }]);

  // Modals & Preview
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [selectedAssignmentForReturn, setSelectedAssignmentForReturn] = useState<AssetAssignment | null>(null);
  const [selectedAssignmentForSlip, setSelectedAssignmentForSlip] = useState<AssetAssignment | null>(null);
  const [previewAssignment, setPreviewAssignment] = useState<AssetAssignment | null>(null);

  const acceptMutation = useMutation({
    mutationFn: (id: number) => assignmentService.acceptAssignment(id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      showToast(`${updated.documentNo} nolu zimmet teslim tutanağı dijital imza hash'iyle onaylandı.`, 'success');
    },
    onError: (err: Error) => {
      showToast(err?.message || 'Zimmet onaylama işlemi başarısız oldu.', 'error');
    },
  });

  const {
    data: assignmentsData,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['assignments'],
    queryFn: () => assignmentService.getAll({ size: 100 }),
  });
  const assignments = useMemo(() => assignmentsData?.items || [], [assignmentsData]);

  // KPI Calculations
  const kpis = useMemo(() => {
    const total = assignments.length;
    const active = assignments.filter((a) => a.status === 'AKTIF').length;
    const returned = assignments.filter((a) => a.status === 'IADE_EDILDI').length;
    return { total, active, returned };
  }, [assignments]);

  // Filtered dataset
  const filteredData = useMemo(() => {
    return assignments.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        item.documentNo?.toLowerCase().includes(q) ||
        item.assetCode?.toLowerCase().includes(q) ||
        item.assetName?.toLowerCase().includes(q) ||
        item.assigneeName?.toLowerCase().includes(q) ||
        item.unit?.toLowerCase().includes(q)
      );
    });
  }, [assignments, statusFilter, globalFilter]);

  // Columns definition
  const columns = useMemo<ColumnDef<AssetAssignment>[]>(
    () => [
      {
        accessorKey: 'documentNo',
        header: 'Belge No',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
            {row.original.documentNo}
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
        accessorKey: 'assigneeName',
        header: 'Zimmetli Personel',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-blue-600" />
              {row.original.assigneeName}
            </div>
            {row.original.assigneeTitle && (
              <div className="text-xs text-slate-500">{row.original.assigneeTitle}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'unit',
        header: 'Müdürlük & Mahalli',
        cell: ({ row }) => (
          <div>
            <div className="text-xs font-medium text-slate-700">{row.original.unit || '—'}</div>
            {row.original.location && (
              <div className="text-xs text-slate-500">{row.original.location}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Durum',
        cell: ({ row }) => (
          <StatusBadge status={row.original.status === 'AKTIF' ? 'ZIMMETLENDI' : 'KAYDEDILDI'} />
        ),
      },
      {
        accessorKey: 'acceptanceStatus',
        header: 'Teslim Onayı',
        cell: ({ row }) => {
          const acc = row.original.acceptanceStatus || 'ONAY_BEKLIYOR';
          if (acc === 'TESLIM_ALINDI') {
            return (
              <div className="flex flex-col gap-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Teslim Alındı
                </span>
                {row.original.acceptedAt && (
                  <span className="text-[10px] text-slate-500 font-mono">
                    {row.original.acceptedAt}
                  </span>
                )}
                {row.original.digitalSignatureHash && (
                  <span
                    className="text-[9px] text-slate-600 dark:text-slate-400 font-mono truncate max-w-[110px]"
                    title={`Dijital İmza Hash: ${row.original.digitalSignatureHash}`}
                  >
                    #{row.original.digitalSignatureHash.substring(0, 10)}...
                  </span>
                )}
              </div>
            );
          }
          if (acc === 'REDDEDILDI') {
            return (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                <AlertCircle className="w-3 h-3 text-rose-500" />
                Reddedildi
              </span>
            );
          }
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3 h-3 text-amber-500" />
              Onay Bekliyor
            </span>
          );
        },
      },
      {
        accessorKey: 'assignedAt',
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 text-xs"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Zimmet Tarihi
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-xs text-slate-600 font-mono">
            {row.original.assignedAt}
          </div>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right">Eylemler</div>,
        cell: ({ row }) => {
          const item = row.original;
          const isAktif = item.status === 'AKTIF';
          return (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedAssignmentForSlip(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors"
                title="Resmi Zimmet Fişi (A4 Çıktı)"
              >
                <FileCheck className="w-3.5 h-3.5 text-blue-600" />
                Fiş
              </button>
              {/* Teslim Alma: Yönetici (canWrite) veya doğrudan zimmetli personelin kendisi */}
              {isAktif && item.acceptanceStatus !== 'TESLIM_ALINDI' && (
                canWrite ||
                Boolean(user?.personnelId && item.personnelId && user.personnelId === item.personnelId) ||
                Boolean(user?.fullName && item.assigneeName && user.fullName.trim().toLowerCase() === item.assigneeName.trim().toLowerCase()) ||
                Boolean(user?.username && item.assigneeName && user.username.trim().toLowerCase() === item.assigneeName.trim().toLowerCase())
              ) && (
                <button
                  type="button"
                  disabled={acceptMutation.isPending}
                  onClick={() => acceptMutation.mutate(item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition-colors"
                  title="Dijital Zimmet Teslim Alma Tutanağını Onayla"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Teslim Al
                </button>
              )}
              {canWrite && isAktif ? (
                <button
                  type="button"
                  data-return-assign-id={item.id}
                  onClick={() => {
                    setSelectedAssignmentForReturn(item);
                    setIsReturnOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
                  title="Zimmeti İade Al"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  İade Al
                </button>
              ) : (
                <span className="text-xs text-slate-600 dark:text-slate-400 italic">
                  {item.returnedAt ? `İade: ${item.returnedAt}` : 'İşlem Yok'}
                </span>
              )}
            </div>
          );
        },
      },
    ],
    [canWrite, user, acceptMutation.isPending]
  );

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (globalFilter) {
      chips.push({
        key: 'q',
        label: 'Arama',
        value: globalFilter,
        onRemove: () => setGlobalFilter(''),
      });
    }
    if (statusFilter !== 'ALL') {
      chips.push({
        key: 'status',
        label: 'Durum',
        value: statusFilter === 'AKTIF' ? 'Aktif Zimmet' : 'İade Edilenler',
        onRemove: () => setStatusFilter('ALL'),
      });
    }
    return chips;
  }, [globalFilter, statusFilter]);

  const handleExportCsv = () => {
    const csv = buildCsvFromRecords(
      filteredData.map((a) => ({
        belgeNo: a.documentNo,
        varlikKodu: a.assetCode,
        varlikAdi: a.assetName,
        personel: a.assigneeName,
        unvan: a.assigneeTitle || '',
        mudurluk: a.unit || '',
        konum: a.location || '',
        durum: a.status,
        teslimOnayi: a.acceptanceStatus || '',
        tarih: a.assignedAt,
      }))
    );
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gebze-zimmetler.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Zimmet ve Taşınır Tahsis Yönetimi"
        description="Belediye personeline tahsis edilen zimmet fişleri, kullanım mahalleri ve ambar iade süreçleri."
        icon={<FileCheck className="w-5 h-5" />}
        actions={
          <>
            <button
              type="button"
              onClick={() => refetch()}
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
                data-action="new-assignment"
                onClick={() => setIsFormOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Yeni Zimmet Fişi Düzenle
              </button>
            )}
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-blue-600 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Toplam Zimmet Fişi</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{kpis.total}</div>
        </div>
        <div className="p-3.5 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-500 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Aktif Zimmetli</div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">{kpis.active}</div>
        </div>
        <div className="p-3.5 bg-surface rounded-xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-slate-400 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Ambara İade Edilen</div>
          <div className="text-2xl font-bold text-slate-700 dark:text-slate-300 mt-1 tabular-nums">{kpis.returned}</div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            id="zimmet-search"
            data-search-input="true"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Fiş no, demirbaş kodu, personel veya birim ara..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                statusFilter === 'ALL' ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tümü
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('AKTIF')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                statusFilter === 'AKTIF' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Aktifler
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('IADE_EDILDI')}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                statusFilter === 'IADE_EDILDI' ? 'bg-slate-700 text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              İade Edilenler
            </button>
          </div>
        </div>
      </div>

      {/* Ana / Detay Bölünmüş Çalışma Paneli */}
      <SplitPane
        paneId="assignments"
        isRightOpen={isPreviewOpen}
        onCloseRight={() => setPreviewOpen(false)}
        rightTitle={previewAssignment ? `Fiş ${previewAssignment.documentNo}` : 'Zimmet Önizleme'}
        left={
          <DataTable<AssetAssignment>
            tableId="assignments"
            data={filteredData}
            columns={columns}
            isLoading={isLoading}
            isFetching={isRefetching}
            error={error as Error | null}
            onRetry={() => refetch()}
            emptyTitle="Zimmet Kaydı Bulunamadı"
            emptyDescription="Filtrelere uygun zimmet kaydı bulunamadı. Arama metnini veya durum filtresini temizleyebilirsiniz."
            sorting={sorting}
            onSortingChange={setSorting}
            pageSize={15}
            getRowId={(r) => String(r.id)}
            onExportCsv={handleExportCsv}
            csvExportFileName="gebze-zimmetler.csv"
            activeFilters={activeFilters}
            onClearAllFilters={() => {
              setGlobalFilter('');
              setStatusFilter('ALL');
            }}
            currentFilterState={{ q: globalFilter, status: statusFilter }}
            onApplySavedFilter={(f) => {
              setGlobalFilter(f.q || '');
              setStatusFilter((f.status as 'ALL' | 'AKTIF' | 'IADE_EDILDI') || 'ALL');
            }}
            activeRowId={previewAssignment ? String(previewAssignment.id) : null}
            onRowClick={(item) => {
              setPreviewAssignment(item);
              setPreviewOpen(true);
            }}
            onRowDoubleClick={(item) => setSelectedAssignmentForSlip(item)}
            getRowContextMenuItems={(item): ContextMenuItem[] => [
              {
                id: 'open-slip',
                label: 'Tutanak Fişini Aç (A4)',
                shortcut: 'Enter',
                icon: <FileCheck className="w-3.5 h-3.5" />,
                onSelect: () => setSelectedAssignmentForSlip(item),
              },
              {
                id: 'return-asset',
                label: 'Ambara İade Al',
                icon: <RotateCcw className="w-3.5 h-3.5" />,
                disabled: !canWrite || item.status !== 'AKTIF',
                disabledReason: !canWrite ? 'Yazma yetkiniz yok' : 'Zaten iade edilmiş zimmet',
                onSelect: () => {
                  setSelectedAssignmentForReturn(item);
                  setIsReturnOpen(true);
                },
              },
            ]}
          />
        }
        right={
          (() => {
            const active = previewAssignment || filteredData[0] || null;
            if (!active) {
              return (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Önizlemek için listeden bir zimmet fişi seçin.
                </div>
              );
            }
            return (
              <div className="space-y-3 text-xs">
                <div className="space-y-1 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-subtle border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                      {active.documentNo}
                    </span>
                    <StatusBadge status={active.status === 'AKTIF' ? 'ZIMMETLENDI' : 'KAYDEDILDI'} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {active.assetName}
                  </h3>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {active.assetCode}
                  </div>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-[11.5px]">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Zimmetli Personel</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {active.assigneeName}
                      {active.assigneeTitle ? ` (${active.assigneeTitle})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Müdürlük & Konum</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {active.unit || '-'} • {active.location || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Zimmet Tarihi</dt>
                    <dd className="font-mono text-slate-700 dark:text-slate-300">{active.assignedAt}</dd>
                  </div>
                  {active.note && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Notlar</dt>
                      <dd className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{active.note}</dd>
                    </div>
                  )}
                </dl>

                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedAssignmentForSlip(active)}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-brand-900 hover:bg-brand-800 text-white font-semibold transition-colors"
                  >
                    Tutanak Fişi (A4)
                  </button>
                  {canWrite && active.status === 'AKTIF' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAssignmentForReturn(active);
                        setIsReturnOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-800 dark:text-amber-200 font-medium border border-amber-200/80 dark:border-amber-800 transition-colors"
                    >
                      Ambara İade Al
                    </button>
                  )}
                </div>
              </div>
            );
          })()
        }
      />

      {/* Modals */}
      <AssignmentFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => refetch()}
      />

      <AssignmentReturnModal
        assignment={selectedAssignmentForReturn}
        isOpen={isReturnOpen}
        onClose={() => {
          setIsReturnOpen(false);
          setSelectedAssignmentForReturn(null);
        }}
        onSuccess={() => refetch()}
      />

      <AssignmentSlipModal
        assignment={selectedAssignmentForSlip}
        isOpen={selectedAssignmentForSlip != null}
        onClose={() => setSelectedAssignmentForSlip(null)}
      />
    </div>
  );
};

