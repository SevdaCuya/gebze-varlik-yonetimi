import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { assetService } from '../../services/assetService';
import { hierarchyService } from '../../services/hierarchyService';
import { Asset, LIFECYCLE_STATUS_LABELS } from '../../types/asset';
import { StatusBadge } from '../../components/common/Badge';
import { DataTable } from '../../components/common/DataTable';
import { PageHeader } from '../../components/common/PageHeader';
import { SplitPane } from '../../components/common/SplitPane';
import type { ContextMenuItem } from '../../components/common/ContextMenu';
import type { ActiveFilterChip } from '../../components/common/dataTableUtils';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';
import { useToast } from '../../hooks/useToast';
import { schedulePrefetch, cancelPrefetch } from '../../utils/prefetch';
import { AssetDetailModal } from './AssetDetailModal';
import { AssetFormModal } from './AssetFormModal';
import { AssetTransferModal } from './AssetTransferModal';
import { AssetLifecycleModal } from './AssetLifecycleModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { BulkImportModal } from './BulkImportModal';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FilterX,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Wrench,
} from 'lucide-react';

export const AssetsView: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canWrite, canDelete, user } = useAuth();
  const { isPreviewOpen, setPreviewOpen, subscribeCommand, setBackgroundTask } = useWorkspace();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);

  // URL state
  const urlPage = Math.max(0, parseInt(searchParams.get('page') || '0', 10));
  const urlSize = Math.min(200, Math.max(1, parseInt(searchParams.get('size') || '15', 10)));
  const urlQ = searchParams.get('q') || '';
  const urlDept = searchParams.get('dept') || '';
  const urlCat = searchParams.get('cat') || '';
  const urlStatus = searchParams.get('status') || '';
  const urlSort = searchParams.get('sort') || '';

  // Local search input for debouncing
  const [searchInput, setSearchInput] = useState(urlQ);
  const [debouncedQ, setDebouncedQ] = useState(urlQ);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput);
      if (searchInput !== urlQ) {
        updateParams({ q: searchInput || undefined, page: 0 });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Sync sorting state from URL
  const initialSorting: SortingState = useMemo(() => {
    if (!urlSort) return [];
    const [id, dir] = urlSort.split(',');
    return [{ id, desc: dir?.toUpperCase() === 'DESC' }];
  }, [urlSort]);

  const [sorting, setSorting] = useState<SortingState>(initialSorting);

  const updateParams = (updates: Record<string, string | number | undefined | null>) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(updates).forEach(([k, v]) => {
          if (v === undefined || v === null || v === '' || (k === 'page' && v === 0)) {
            next.delete(k);
          } else {
            next.set(k, String(v));
          }
        });
        return next;
      },
      { replace: true }
    );
  };

  // Modals state
  const [selectedAssetIdForDetail, setSelectedAssetIdForDetail] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [assetToEdit, setAssetToEdit] = useState<Asset | null>(null);

  // TopBar veya Ctrl+K Komut Paletinden gelen ?new=1 veya ?openAssetId= parametreleriyle otomatik açılış
  useEffect(() => {
    if (searchParams.get('new') === '1' && canWrite) {
      setAssetToEdit(null);
      setIsFormOpen(true);
      updateParams({ new: undefined });
    }
    const openId = searchParams.get('openAssetId');
    if (openId && !Number.isNaN(Number(openId))) {
      setSelectedAssetIdForDetail(Number(openId));
      setIsDetailOpen(true);
      updateParams({ openAssetId: undefined });
    }
  }, [searchParams, canWrite]);

  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [assetToTransfer, setAssetToTransfer] = useState<Asset | null>(null);

  const [isLifecycleOpen, setIsLifecycleOpen] = useState(false);
  const [assetForLifecycle, setAssetForLifecycle] = useState<Asset | null>(null);
  const [lifecyclePreselectedTarget, setLifecyclePreselectedTarget] = useState<string | undefined>();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [assetToDelete, setAssetToDelete] = useState<Asset | null>(null);

  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  // Lookups Queries
  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: hierarchyService.getCategories,
  });

  // Assets Query
  const {
    data: pageData,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['assets', urlPage, urlSize, debouncedQ, urlDept, urlCat, urlStatus, urlSort],
    queryFn: () =>
      assetService.getAll({
        page: urlPage,
        size: urlSize,
        q: debouncedQ || undefined,
        departmentId: urlDept ? Number(urlDept) : undefined,
        categoryId: urlCat ? Number(urlCat) : undefined,
        status: urlStatus || undefined,
        sort: urlSort || undefined,
      }),
    placeholderData: keepPreviousData,
  });

  const assets = useMemo(() => pageData?.items || [], [pageData]);
  const total = pageData?.total || 0;
  const totalPages = pageData?.totalPages || 0;

  // Reset filters
  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    updateParams({
      q: undefined,
      dept: undefined,
      cat: undefined,
      status: undefined,
      sort: undefined,
      page: 0,
    });
    setSorting([]);
  };

  // TanStack Table Columns
  const columns = useMemo<ColumnDef<Asset>[]>(
    () => [
      {
        accessorKey: 'code',
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 text-xs whitespace-nowrap"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Varlık Kodu
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="whitespace-nowrap">
              <span className="font-mono text-xs font-bold text-blue-700">{item.code}</span>
              {item.barcode && (
                <div className="text-[10px] font-mono text-slate-500 mt-0.5">{item.barcode}</div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'name',
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 text-xs whitespace-nowrap"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Varlık Adı & Model
            {column.getIsSorted() === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
            ) : column.getIsSorted() === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="max-w-[160px] xl:max-w-[220px]">
              <div className="font-semibold text-slate-800 truncate" title={item.name}>
                {item.name}
              </div>
              {item.brandModel && (
                <div className="text-[10px] text-slate-500 truncate" title={item.brandModel}>
                  {item.brandModel}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'category',
        header: 'Kategori',
        cell: ({ row }) => (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium border border-slate-200 whitespace-nowrap inline-block">
            {row.original.category}
          </span>
        ),
      },
      {
        id: 'location',
        header: 'Konum / Oda',
        cell: ({ row }) => {
          const item = row.original;
          const bldStr = item.buildingName
            ? `${item.buildingName}${item.floorName ? ` - ${item.floorName}` : ''}`
            : null;
          const roomStr = item.roomNumber
            ? `Oda ${item.roomNumber}${item.roomName ? ` (${item.roomName})` : ''}`
            : item.location || '-';

          return (
            <div className="text-xs text-slate-700 max-w-[130px] xl:max-w-[180px]">
              {bldStr && <div className="font-medium truncate" title={bldStr}>{bldStr}</div>}
              <div className="text-slate-500 truncate text-[11px]" title={roomStr}>{roomStr}</div>
            </div>
          );
        },
      },
      {
        accessorKey: 'departmentName',
        header: 'Müdürlük',
        cell: ({ row }) => (
          <div className="text-xs text-slate-700 max-w-[130px] xl:max-w-[170px] truncate" title={row.original.departmentName || row.original.unit || '-'}>
            {row.original.departmentName || row.original.unit || '-'}
          </div>
        ),
      },
      {
        accessorKey: 'assignee',
        header: 'Zimmetli Personel',
        cell: ({ row }) => {
          const val = row.original.assignee;
          const isAssigned = val && !val.toLowerCase().includes('atanmamış');
          return (
            <div className="max-w-[120px] xl:max-w-[160px] truncate" title={val || 'Atanmamış'}>
              <span
                className={`text-xs ${
                  isAssigned ? 'font-medium text-slate-800 dark:text-slate-200' : 'text-slate-600 dark:text-slate-400 italic'
                }`}
              >
                {val || 'Atanmamış'}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'estimatedValue',
        header: ({ column }) => (
          <button
            type="button"
            className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-700 text-xs text-right w-full justify-end whitespace-nowrap"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Rayiç Değer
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
          <div className="text-right font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
            {formatCurrency(row.original.estimatedValue)}
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Yaşam Döngüsü',
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <StatusBadge status={row.original.lifecycleStatus || row.original.status} />
          </div>
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-right whitespace-nowrap pr-1">Eylemler</div>,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                data-open-detail-id={item.id}
                onClick={() => {
                  setSelectedAssetIdForDetail(item.id);
                  setIsDetailOpen(true);
                }}
                className="p-1 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                title="Detay Görüntüle"
              >
                <Eye className="w-4 h-4" />
              </button>

              {canWrite && (
                <>
                  <button
                    type="button"
                    data-action="transfer"
                    data-id={item.id}
                    onClick={() => {
                      setAssetToTransfer(item);
                      setIsTransferOpen(true);
                    }}
                    className="p-1 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
                    title="Konum Transferi"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-action="lifecycle"
                    data-id={item.id}
                    onClick={() => {
                      setAssetForLifecycle(item);
                      setLifecyclePreselectedTarget(undefined);
                      setIsLifecycleOpen(true);
                    }}
                    className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                    title="Yaşam Döngüsü Geçişi"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    data-action="edit"
                    data-id={item.id}
                    onClick={() => {
                      setAssetToEdit(item);
                      setIsFormOpen(true);
                    }}
                    className="p-1.5 text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Düzenle"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </>
              )}

              {canDelete && (
                <button
                  type="button"
                  data-action="delete"
                  data-id={item.id}
                  onClick={() => {
                    setAssetToDelete(item);
                    setIsDeleteOpen(true);
                  }}
                  className="p-1.5 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Sil (Arşive Al)"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [canWrite, canDelete]
  );

  const handleExportCsv = useCallback(() => {
    setBackgroundTask({ label: 'Envanter CSV aktarılıyor…', progress: 80 });
    const exportUrl = assetService.getExportUrl({
      q: urlQ || undefined,
      departmentId: urlDept ? Number(urlDept) : undefined,
      categoryId: urlCat ? Number(urlCat) : undefined,
      status: urlStatus || undefined,
      sort: urlSort || undefined,
    });
    window.open(exportUrl, '_blank');
    window.setTimeout(() => setBackgroundTask(null), 900);
  }, [urlQ, urlDept, urlCat, urlStatus, urlSort, setBackgroundTask]);

  useEffect(() => {
    return subscribeCommand((cmd) => {
      if (cmd === 'new-asset' && canWrite) {
        setAssetToEdit(null);
        setIsFormOpen(true);
      } else if (cmd === 'export-csv') {
        handleExportCsv();
      } else if (cmd === 'focus-search') {
        document.getElementById('asset-query')?.focus();
      }
    });
  }, [subscribeCommand, canWrite, handleExportCsv]);

  const getAssetContextMenu = (item: Asset): ContextMenuItem[] => {
    const status = item.lifecycleStatus || item.status;
    const isTerminal = status === 'HURDA' || status === 'DEVREDILDI' || status === 'TERKIN';
    return [
      {
        id: 'open-page',
        label: 'Aç (Tam Sayfa Detay)',
        shortcut: 'Enter',
        icon: <ExternalLink className="w-3.5 h-3.5" />,
        onSelect: () => navigate(`/assets/${item.id}`),
      },
      {
        id: 'open-modal',
        label: 'Yeni Sekmede / Kartta Aç',
        icon: <Eye className="w-3.5 h-3.5" />,
        onSelect: () => {
          setSelectedAssetIdForDetail(item.id);
          setIsDetailOpen(true);
        },
      },
      { id: 'sep-1', type: 'separator' },
      {
        id: 'edit',
        label: 'Varlığı Düzenle',
        shortcut: 'F2',
        icon: <Pencil className="w-3.5 h-3.5" />,
        disabled: !canWrite,
        disabledReason: 'Düzenleme yetkiniz bulunmuyor',
        onSelect: () => {
          setAssetToEdit(item);
          setIsFormOpen(true);
        },
      },
      {
        id: 'transfer',
        label: 'Transfer / Zimmetle',
        icon: <Send className="w-3.5 h-3.5" />,
        disabled: !canWrite || isTerminal,
        disabledReason: !canWrite
          ? 'Yazma yetkiniz bulunmuyor'
          : 'Hurda / devredilmiş varlık transfer edilemez',
        onSelect: () => {
          setAssetToTransfer(item);
          setIsTransferOpen(true);
        },
      },
      {
        id: 'maintenance',
        label: 'Bakıma Gönder',
        icon: <Wrench className="w-3.5 h-3.5" />,
        disabled: !canWrite || isTerminal,
        disabledReason: !canWrite
          ? 'Yazma yetkiniz bulunmuyor'
          : 'Hurda / devredilmiş varlık bakıma alınamaz',
        onSelect: () => {
          setAssetForLifecycle(item);
          setLifecyclePreselectedTarget('BAKIMDA');
          setIsLifecycleOpen(true);
        },
      },
      { id: 'sep-2', type: 'separator' },
      {
        id: 'copy-code',
        label: 'Varlık Kodunu Kopyala',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          void navigator.clipboard?.writeText(item.code);
          showToast(`${item.code} panoya kopyalandı.`, 'info');
        },
      },
      { id: 'sep-3', type: 'separator' },
      {
        id: 'delete',
        label: 'Sil (Arşive Al)',
        shortcut: 'Del',
        danger: true,
        icon: <Trash2 className="w-3.5 h-3.5" />,
        disabled: !canDelete,
        disabledReason: 'Arşivleme yetkiniz bulunmuyor',
        onSelect: () => {
          setAssetToDelete(item);
          setIsDeleteOpen(true);
        },
      },
    ];
  };

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (urlQ) {
      chips.push({
        key: 'q',
        label: 'Arama',
        value: urlQ,
        onRemove: () => {
          setSearchInput('');
          setDebouncedQ('');
          updateParams({ q: undefined, page: 0 });
        },
      });
    }
    if (urlDept) {
      const deptName = departments.find((d) => String(d.id) === urlDept)?.name || `#${urlDept}`;
      chips.push({
        key: 'dept',
        label: 'Müdürlük',
        value: deptName,
        onRemove: () => updateParams({ dept: undefined, page: 0 }),
      });
    }
    if (urlCat) {
      const catName = categories.find((c) => String(c.id) === urlCat)?.name || `#${urlCat}`;
      chips.push({
        key: 'cat',
        label: 'Kategori',
        value: catName,
        onRemove: () => updateParams({ cat: undefined, page: 0 }),
      });
    }
    if (urlStatus) {
      chips.push({
        key: 'status',
        label: 'Durum',
        value: LIFECYCLE_STATUS_LABELS[urlStatus] || urlStatus,
        onRemove: () => updateParams({ status: undefined, page: 0 }),
      });
    }
    return chips;
  }, [urlQ, urlDept, urlCat, urlStatus, departments, categories]);

  const handleSortChange = (nextSorting: SortingState) => {
    setSorting(nextSorting);
    const sortStr = nextSorting.length
      ? `${nextSorting[0].id},${nextSorting[0].desc ? 'DESC' : 'ASC'}`
      : undefined;
    updateParams({ sort: sortStr, page: 0 });
  };

  const handleApplySavedFilter = (filters: Record<string, string>) => {
    setSearchInput(filters.q || '');
    setDebouncedQ(filters.q || '');
    updateParams({
      q: filters.q || undefined,
      dept: user?.role === 'DEPT_MANAGER' ? urlDept || undefined : filters.dept || undefined,
      cat: filters.cat || undefined,
      status: filters.status || undefined,
      page: 0,
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Demirbaş ve Varlık Envanteri"
        description="Kayıtlı taşınır, demirbaş ve kurumsal varlık envanteri yönetimi"
        badge={
          <span className="px-2 py-0.5 rounded-md bg-subtle text-slate-700 dark:text-slate-300 text-[11px] font-mono font-semibold tabular-nums">
            {total > 10000 ? '10.000+' : total} kayıt
          </span>
        }
        actions={
          <>
            <button
              type="button"
              id="btn-export-assets-csv"
              data-action="export-assets-csv"
              onClick={handleExportCsv}
              className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-surface text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-subtle transition-colors shrink-0"
              title="Filtrelenmiş varlıkları CSV (Excel) formatında indir"
            >
              <Download className="w-3.5 h-3.5 mr-1.5 text-teal-600" />
              CSV Aktar
            </button>

            {(user?.role === 'ADMIN' || user?.role === 'DEPT_MANAGER') && (
              <button
                type="button"
                id="btn-open-bulk-import"
                data-action="open-bulk-import"
                onClick={() => setIsBulkImportOpen(true)}
                className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-surface text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-subtle transition-colors shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                Toplu Excel
              </button>
            )}

            {canWrite && (
              <button
                type="button"
                id="btn-open-asset-form"
                onClick={() => {
                  setAssetToEdit(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Yeni Varlık Ekle
              </button>
            )}
          </>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Global Search */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              id="asset-query"
              data-search-input="true"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Varlık kodu, adı, seri no veya barkod..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all"
            />
          </div>

          {/* Department Filter */}
          <div>
            <select
              id="asset-filter-dept"
              aria-label="Müdürlük filtresi"
              value={urlDept}
              disabled={user?.role === 'DEPT_MANAGER'}
              onChange={(e) => updateParams({ dept: e.target.value || undefined, page: 0 })}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="">Tüm Müdürlükler ({departments.length})</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              id="asset-filter-cat"
              aria-label="Kategori filtresi"
              value={urlCat}
              onChange={(e) => updateParams({ cat: e.target.value || undefined, page: 0 })}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all"
            >
              <option value="">Tüm Kategoriler ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <select
              id="asset-filter-status"
              aria-label="Durum filtresi"
              value={urlStatus}
              onChange={(e) => updateParams({ status: e.target.value || undefined, page: 0 })}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition-all"
            >
              <option value="">Tüm Durumlar</option>
              <option value="SATIN_ALINDI">Satın Alındı</option>
              <option value="KAYDEDILDI">Kaydedildi (Depoda)</option>
              <option value="ZIMMETLENDI">Zimmetlendi</option>
              <option value="KULLANIMDA">Kullanımda (Ortak)</option>
              <option value="BAKIMDA">Bakımda</option>
              <option value="PASIF_ASKIDA">Pasif / Askıda</option>
              <option value="HURDAYA_AYRILDI">Hurdaya Ayrıldı (HEK)</option>
              <option value="DEVREDILDI">Devredildi</option>
              <option value="BAGISLANDI">Bağışlandı</option>
              <option value="SATILDI">Satıldı</option>
              <option value="ZAYIAT_CALINMA">Zayiat / Çalınma</option>
            </select>

            {(searchInput || urlDept || urlCat || urlStatus || urlSort) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors shrink-0"
                title="Filtreleri Temizle"
              >
                <FilterX className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results Info */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="tabular-nums">
            Toplam <strong>{total > 10000 ? '10.000+' : total}</strong> kayıt &bull; Bu sayfada:{' '}
            <strong>{assets.length}</strong> varlık
          </div>
          {isFetching && (
            <div className="flex items-center text-teal-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
              Yenileniyor...
            </div>
          )}
        </div>
      </div>

      {/* Ana / Detay Bölünmüş Çalışma Paneli */}
      <SplitPane
        paneId="assets"
        isRightOpen={isPreviewOpen}
        onCloseRight={() => setPreviewOpen(false)}
        rightTitle={previewAsset ? `${previewAsset.code} Önizleme` : 'Varlık Önizleme'}
        left={
          <DataTable<Asset>
            tableId="assets"
            data={assets}
            columns={columns}
            isLoading={isLoading}
            isFetching={isFetching}
            error={error as Error | null}
            onRetry={() => refetch()}
            emptyTitle="Varlık Kaydı Bulunamadı"
            emptyDescription="Arama kriterlerine uygun demirbaş kaydı bulunamadı. Filtreleri temizleyebilir veya yeni varlık kaydı ekleyebilirsiniz."
            manualPagination
            manualSorting
            pageIndex={urlPage}
            pageSize={urlSize}
            totalCount={total}
            totalPages={totalPages}
            pageSizeOptions={[15, 25, 50, 100]}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
            onPageSizeChange={(nextSize) => updateParams({ size: nextSize, page: 0 })}
            sorting={sorting}
            onSortingChange={handleSortChange}
            getRowId={(r) => String(r.id)}
            csvExportFileName="gebze-varlik-envanteri.csv"
            activeFilters={activeFilters}
            onClearAllFilters={handleResetFilters}
            currentFilterState={{
              q: urlQ,
              dept: urlDept,
              cat: urlCat,
              status: urlStatus,
            }}
            onApplySavedFilter={handleApplySavedFilter}
            activeRowId={previewAsset ? String(previewAsset.id) : null}
            onRowClick={(item) => {
              setPreviewAsset(item);
              setPreviewOpen(true);
            }}
            onRowDoubleClick={(item) => navigate(`/assets/${item.id}`)}
            onRowHover={(item) =>
              schedulePrefetch(queryClient, ['asset-detail-page', item.id], () =>
                assetService.getById(item.id)
              )
            }
            onRowHoverCancel={cancelPrefetch}
            onRowEdit={
              canWrite
                ? (item) => {
                    setAssetToEdit(item);
                    setIsFormOpen(true);
                  }
                : undefined
            }
            onRowDelete={
              canDelete
                ? (item) => {
                    setAssetToDelete(item);
                    setIsDeleteOpen(true);
                  }
                : undefined
            }
            getRowContextMenuItems={getAssetContextMenu}
          />
        }
        right={
          (() => {
            const active = previewAsset || assets[0] || null;
            if (!active) {
              return (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Önizlemek için listeden bir varlık satırı seçin.
                </div>
              );
            }
            return (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-subtle text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                      {active.code}
                    </span>
                    <StatusBadge status={active.lifecycleStatus || active.status} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                    {active.name}
                  </h3>
                  {(active.categoryName || active.category) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {active.categoryName || active.category}
                      {active.brandModel ? ` • ${active.brandModel}` : ''}
                    </div>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11.5px]">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Sorumlu / Zimmet</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {active.assignee || 'Ambar (Atanmamış)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Müdürlük</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {active.departmentName || active.unit || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Konum</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {active.location || active.roomName || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Edinme Değeri</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatCurrency(active.estimatedValue)}
                    </dd>
                  </div>
                  {active.serialNumber && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Seri No</dt>
                      <dd className="font-mono text-slate-700 dark:text-slate-300 truncate">{active.serialNumber}</dd>
                    </div>
                  )}
                  {active.barcode && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Barkod</dt>
                      <dd className="font-mono text-slate-700 dark:text-slate-300 truncate">{active.barcode}</dd>
                    </div>
                  )}
                </dl>

                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/assets/${active.id}`)}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-brand-900 hover:bg-brand-800 text-white font-semibold transition-colors text-center"
                  >
                    Yeni Sekmede Aç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAssetIdForDetail(active.id);
                      setIsDetailOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    Detay Kartı
                  </button>
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetToEdit(active);
                          setIsFormOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium border border-slate-200 dark:border-slate-700 transition-colors"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAssetToTransfer(active);
                          setIsTransferOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-800 dark:text-teal-200 font-medium border border-teal-200/70 dark:border-teal-800 transition-colors"
                      >
                        Transfer
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })()
        }
      />

      {/* 1. Asset Detail Modal */}
      <AssetDetailModal
        assetId={selectedAssetIdForDetail}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedAssetIdForDetail(null);
        }}
        onOpenTransfer={(asset) => {
          setAssetToTransfer(asset);
          setIsTransferOpen(true);
        }}
        onOpenLifecycle={(asset, target) => {
          setAssetForLifecycle(asset);
          setLifecyclePreselectedTarget(target);
          setIsLifecycleOpen(true);
        }}
        onOpenEdit={(asset) => {
          setAssetToEdit(asset);
          setIsFormOpen(true);
        }}
      />

      {/* 2. Asset Form Modal (Create / Edit) */}
      <AssetFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setAssetToEdit(null);
        }}
        assetToEdit={assetToEdit}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          refetch();
        }}
      />

      {/* 3. Asset Transfer Modal */}
      <AssetTransferModal
        isOpen={isTransferOpen}
        onClose={() => {
          setIsTransferOpen(false);
          setAssetToTransfer(null);
        }}
        asset={assetToTransfer}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          refetch();
        }}
      />

      {/* 4. Asset Lifecycle Modal */}
      <AssetLifecycleModal
        isOpen={isLifecycleOpen}
        onClose={() => {
          setIsLifecycleOpen(false);
          setAssetForLifecycle(null);
          setLifecyclePreselectedTarget(undefined);
        }}
        asset={assetForLifecycle}
        preselectedTarget={lifecyclePreselectedTarget}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          refetch();
        }}
      />

      {/* 5. Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setAssetToDelete(null);
        }}
        asset={assetToDelete}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          refetch();
        }}
      />

      {/* 6. Bulk Import Modal */}
      <BulkImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['assets'] });
          refetch();
        }}
      />
    </div>
  );
};
