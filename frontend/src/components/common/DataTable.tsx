import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { WorkspaceContext } from '../../context/workspaceContextShared';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  ColumnDef,
  flexRender,
  SortingState,
  VisibilityState,
  RowSelectionState,
  ColumnSizingState,
} from '@tanstack/react-table';
import {
  Bookmark,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FilterX,
  RefreshCw,
  Rows3,
  Trash2,
  X,
  CheckSquare,
} from 'lucide-react';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { formatNumber } from './formatters';
import {
  ActiveFilterChip,
  buildCsvFromRecords,
  DENSITY_CELL_PADDING,
  DENSITY_LABELS,
  loadColumnVisibility,
  loadSavedFilters,
  loadTableDensity,
  saveColumnVisibility,
  SavedTableFilter,
  saveSavedFilters,
  saveTableDensity,
  TableDensity,
} from './dataTableUtils';

export interface BulkAction<TData> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'danger';
  onClick: (selectedRows: TData[]) => void;
}

export interface DataTableProps<TData> {
  tableId: string;
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  isLoading?: boolean;
  isFetching?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;

  // Pagination & sorting
  manualPagination?: boolean;
  manualSorting?: boolean;
  pageIndex?: number;
  pageSize?: number;
  totalCount?: number;
  totalPages?: number;
  pageSizeOptions?: number[];
  onPageChange?: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  sorting?: SortingState;
  onSortingChange?: (nextSorting: SortingState) => void;

  // Selection, bulk actions, export & row drawer/split/context actions
  enableRowSelection?: boolean;
  getRowId?: (row: TData, index: number) => string;
  bulkActions?: BulkAction<TData>[];
  onExportCsv?: () => void;
  csvExportFileName?: string;
  onRowClick?: (row: TData) => void;
  onRowDoubleClick?: (row: TData) => void;
  onRowEdit?: (row: TData) => void;
  onRowDelete?: (row: TData) => void;
  onRowHover?: (row: TData) => void;
  onRowHoverCancel?: () => void;
  getRowContextMenuItems?: (row: TData) => ContextMenuItem[];
  activeRowId?: string | null;

  // Filter chips & saved filters
  activeFilters?: ActiveFilterChip[];
  onClearAllFilters?: () => void;
  currentFilterState?: Record<string, string>;
  onApplySavedFilter?: (filters: Record<string, string>) => void;

  // Toolbar slots & layout
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  maxHeightClass?: string;
}

export function DataTable<TData>({
  tableId,
  data,
  columns,
  isLoading = false,
  isFetching = false,
  error = null,
  onRetry,
  emptyTitle = 'Kayıt Bulunamadı',
  emptyDescription = 'Arama veya filtre kriterlerinize uygun kayıt bulunmuyor.',
  emptyAction,
  manualPagination = false,
  manualSorting = false,
  pageIndex = 0,
  pageSize = 15,
  totalCount,
  totalPages: propTotalPages,
  pageSizeOptions = [15, 25, 50, 100],
  onPageChange,
  onPageSizeChange,
  sorting: controlledSorting,
  onSortingChange,
  enableRowSelection = true,
  getRowId,
  bulkActions,
  onExportCsv,
  csvExportFileName = 'disa-aktarim.csv',
  onRowClick,
  onRowDoubleClick,
  onRowEdit,
  onRowDelete,
  onRowHover,
  onRowHoverCancel,
  getRowContextMenuItems,
  activeRowId,
  activeFilters = [],
  onClearAllFilters,
  currentFilterState,
  onApplySavedFilter,
  toolbarLeft,
  toolbarRight,
  maxHeightClass = 'max-h-[calc(100vh-300px)]',
}: DataTableProps<TData>) {
  const workspace = useContext(WorkspaceContext);
  const [localDensity, setLocalDensity] = useState<TableDensity>(() => loadTableDensity(tableId));
  const density = workspace?.density ?? localDensity;
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() =>
    loadColumnVisibility(tableId)
  );
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const [internalPagination, setInternalPagination] = useState({ pageIndex: 0, pageSize });
  const [savedFilters, setSavedFilters] = useState<SavedTableFilter[]>(() =>
    loadSavedFilters(tableId)
  );

  const [isColsOpen, setIsColsOpen] = useState(false);
  const [isDensityOpen, setIsDensityOpen] = useState(false);
  const [isSavedOpen, setIsSavedOpen] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const [focusedRowIdx, setFocusedRowIdx] = useState<number>(-1);
  const [contextMenuState, setContextMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    items: ContextMenuItem[];
  }>({ isOpen: false, x: 0, y: 0, items: [] });

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const lastAnchorIdxRef = useRef<number>(-1);
  const colsRef = useRef<HTMLDivElement>(null);
  const densityRef = useRef<HTMLDivElement>(null);
  const savedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (colsRef.current && !colsRef.current.contains(target)) setIsColsOpen(false);
      if (densityRef.current && !densityRef.current.contains(target)) setIsDensityOpen(false);
      if (savedRef.current && !savedRef.current.contains(target)) setIsSavedOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsColsOpen(false);
        setIsDensityOpen(false);
        setIsSavedOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  // Reset selection when dataset changes across pages
  useEffect(() => {
    setRowSelection({});
  }, [data]);

  const activeSorting = controlledSorting ?? internalSorting;
  const activePageIndex = manualPagination ? pageIndex : internalPagination.pageIndex;
  const activePageSize = manualPagination ? pageSize : internalPagination.pageSize;

  const finalColumns = useMemo<ColumnDef<TData, unknown>[]>(() => {
    if (!enableRowSelection) return columns;
    const selectCol: ColumnDef<TData, unknown> = {
      id: '__select__',
      size: 40,
      enableResizing: false,
      enableHiding: false,
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label="Tüm satırları seç"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-teal-600 text-teal-600 focus:ring-teal-500 cursor-pointer"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label="Satırı seç"
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onChange={row.getToggleSelectedHandler()}
          onClick={(e) => e.stopPropagation()}
          className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 accent-teal-600 text-teal-600 focus:ring-teal-500 cursor-pointer"
        />
      ),
    };
    return [selectCol, ...columns];
  }, [columns, enableRowSelection]);

  const effectiveTotalCount = totalCount ?? data.length;
  const effectiveTotalPages = manualPagination
    ? propTotalPages ?? Math.max(1, Math.ceil(effectiveTotalCount / activePageSize))
    : Math.max(1, Math.ceil(data.length / activePageSize));

  const table = useReactTable({
    data,
    columns: finalColumns,
    pageCount: effectiveTotalPages,
    manualPagination,
    manualSorting,
    enableRowSelection,
    enableColumnResizing: true,
    columnResizeMode: 'onChange',
    getRowId: getRowId ? (row, idx) => getRowId(row, idx) : undefined,
    state: {
      sorting: activeSorting,
      columnVisibility,
      columnSizing,
      rowSelection,
      pagination: {
        pageIndex: activePageIndex,
        pageSize: activePageSize,
      },
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(activeSorting) : updater;
      if (onSortingChange) onSortingChange(next);
      else setInternalSorting(next);
    },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater;
      setColumnVisibility(next);
      saveColumnVisibility(tableId, next);
    },
    onColumnSizingChange: setColumnSizing,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => {
      const current = { pageIndex: activePageIndex, pageSize: activePageSize };
      const next = typeof updater === 'function' ? updater(current) : updater;
      if (manualPagination) {
        if (next.pageSize !== activePageSize && onPageSizeChange) {
          onPageSizeChange(next.pageSize);
        } else if (next.pageIndex !== activePageIndex && onPageChange) {
          onPageChange(next.pageIndex);
        }
      } else {
        setInternalPagination(next);
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: manualSorting ? undefined : getSortedRowModel(),
    getPaginationRowModel: manualPagination ? undefined : getPaginationRowModel(),
  });

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const selectedRowCount = selectedRows.length;
  const setTableStats = workspace?.setTableStats;

  useEffect(() => {
    if (!setTableStats) return;
    setTableStats({
      total: effectiveTotalCount,
      loaded: data.length,
      selectedCount: selectedRowCount,
      label: tableId,
    });
  }, [setTableStats, effectiveTotalCount, data.length, selectedRowCount, tableId]);

  useEffect(() => {
    if (!setTableStats) return;
    return () => setTableStats(null);
  }, [setTableStats]);

  const handleDensityChange = (next: TableDensity) => {
    if (workspace) {
      workspace.setDensity(next);
    } else {
      setLocalDensity(next);
    }
    saveTableDensity(tableId, next);
    setIsDensityOpen(false);
  };

  const handleSaveCurrentFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFilterName.trim();
    if (!name || !currentFilterState) return;
    const nextItem: SavedTableFilter = {
      id: Date.now().toString(),
      name,
      filters: currentFilterState,
    };
    const nextList = [nextItem, ...savedFilters].slice(0, 12);
    setSavedFilters(nextList);
    saveSavedFilters(tableId, nextList);
    setNewFilterName('');
  };

  const handleDeleteSavedFilter = (id: string) => {
    const nextList = savedFilters.filter((f) => f.id !== id);
    setSavedFilters(nextList);
    saveSavedFilters(tableId, nextList);
  };

  const handleClientCsvExport = (rowsToExport: TData[], filename: string) => {
    workspace?.setBackgroundTask({ label: 'CSV dışa aktarılıyor…', progress: 85 });
    const plain = rowsToExport.map((r) => r as unknown as Record<string, unknown>);
    const csv = buildCsvFromRecords(plain);
    if (!csv) {
      workspace?.setBackgroundTask(null);
      return;
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    window.setTimeout(() => workspace?.setBackgroundTask(null), 900);
  };

  const cellPad = DENSITY_CELL_PADDING[density];
  const hideableColumns = table
    .getAllLeafColumns()
    .filter((col) => col.getCanHide() && col.id !== 'actions');

  const renderedRows = table.getRowModel().rows;
  const visibleColCount = table.getVisibleLeafColumns().length;

  return (
    <div className="space-y-2.5">
      {/* Tablo Kontrol Şeridi: Yoğunluk, Sütunlar, Kayıtlı Filtreler, CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {toolbarLeft}
          {isFetching && (
            <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 font-medium">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Yenileniyor...
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {toolbarRight}

          {/* Kayıtlı Filtreler */}
          {onApplySavedFilter && currentFilterState && (
            <div className="relative" ref={savedRef}>
              <button
                type="button"
                onClick={() => setIsSavedOpen((p) => !p)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition-colors"
                title="Kayıtlı Filtreler"
              >
                <Bookmark className="w-3.5 h-3.5 text-teal-600" />
                <span className="hidden sm:inline">Kayıtlı Filtreler</span>
                {savedFilters.length > 0 && (
                  <span className="px-1.5 py-0 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-[10px] font-bold">
                    {savedFilters.length}
                  </span>
                )}
              </button>

              {isSavedOpen && (
                <div className="absolute right-0 mt-1.5 w-72 bg-surface rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-3 z-40 space-y-2.5 animate-modal-enter">
                  <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <BookmarkPlus className="w-3.5 h-3.5 text-teal-600" />
                    Mevcut Filtreyi Kaydet
                  </div>
                  <form onSubmit={handleSaveCurrentFilter} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newFilterName}
                      onChange={(e) => setNewFilterName(e.target.value)}
                      placeholder="Örn: Fen İşleri Bakımdakiler"
                      className="flex-1 h-7 px-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={!newFilterName.trim()}
                      className="h-7 px-2.5 rounded-md bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-[11px] font-semibold"
                    >
                      Kaydet
                    </button>
                  </form>

                  <div className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1 max-h-48 overflow-y-auto">
                    {savedFilters.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-2">
                        Henüz kayıtlı filtre yok.
                      </p>
                    ) : (
                      savedFilters.map((sf) => (
                        <div
                          key={sf.id}
                          className="flex items-center justify-between gap-1 px-2 py-1 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onApplySavedFilter(sf.filters);
                              setIsSavedOpen(false);
                            }}
                            className="flex-1 text-left text-xs font-medium text-slate-700 dark:text-slate-200 truncate"
                          >
                            {sf.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedFilter(sf.id)}
                            aria-label={`${sf.name} filtresini sil`}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Yoğunluk Seçici */}
          <div className="relative" ref={densityRef}>
            <button
              type="button"
              onClick={() => setIsDensityOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition-colors"
              title="Tablo Yoğunluğu"
            >
              <Rows3 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{DENSITY_LABELS[density]}</span>
            </button>

            {isDensityOpen && (
              <div className="absolute right-0 mt-1.5 w-36 bg-surface rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1 z-40 animate-modal-enter">
                {(['comfortable', 'normal', 'compact'] as TableDensity[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleDensityChange(mode)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      density === mode
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {DENSITY_LABELS[mode]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sütun Göster / Gizle */}
          {hideableColumns.length > 0 && (
            <div className="relative" ref={colsRef}>
              <button
                type="button"
                onClick={() => setIsColsOpen((p) => !p)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium transition-colors"
                title="Sütunları Göster / Gizle"
              >
                <Columns3 className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Sütunlar</span>
              </button>

              {isColsOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-surface rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2.5 z-40 space-y-1.5 animate-modal-enter">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Görünür Sütunlar
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setColumnVisibility({});
                        saveColumnVisibility(tableId, {});
                      }}
                      className="text-[10px] font-semibold text-teal-600 hover:underline"
                    >
                      Sıfırla
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {hideableColumns.map((col) => {
                      const label =
                        typeof col.columnDef.header === 'string'
                          ? col.columnDef.header
                          : col.id;
                      return (
                        <label
                          key={col.id}
                          className="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs text-slate-700 dark:text-slate-200"
                        >
                          <input
                            type="checkbox"
                            checked={col.getIsVisible()}
                            onChange={col.getToggleVisibilityHandler()}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className="truncate">{label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CSV Dışa Aktar */}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold transition-colors"
              title="Tablo verilerini CSV olarak indir"
            >
              <Download className="w-3.5 h-3.5 text-teal-600" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Aktif Filtre Chip'leri */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Aktif Filtreler:
          </span>
          {activeFilters.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 font-medium"
            >
              <span className="text-teal-600 dark:text-teal-400 font-semibold">{chip.label}:</span>
              <span>{chip.value}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`${chip.label} filtresini kaldır`}
                className="ml-0.5 p-0.5 rounded-full hover:bg-teal-100 dark:hover:bg-teal-900"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {onClearAllFilters && (
            <button
              type="button"
              onClick={onClearAllFilters}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:underline"
            >
              <FilterX className="w-3 h-3" />
              Tümünü Temizle
            </button>
          )}
        </div>
      )}

      {/* Toplu İşlem Çubuğu */}
      {enableRowSelection && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-navy-900 text-white text-xs shadow-sm animate-page-enter">
          <div className="flex items-center gap-2 font-semibold">
            <CheckSquare className="w-4 h-4 text-teal-400" />
            <span className="tabular-nums">{formatNumber(selectedRows.length)} satır seçildi</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {bulkActions?.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => act.onClick(selectedRows)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  act.variant === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-teal-600 hover:bg-teal-700 text-white'
                }`}
              >
                {act.icon}
                <span>{act.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleClientCsvExport(selectedRows, csvExportFileName)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Seçilenleri CSV İndir
            </button>
            <button
              type="button"
              onClick={() => setRowSelection({})}
              className="px-2.5 py-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 font-medium transition-colors"
            >
              Seçimi Temizle
            </button>
          </div>
        </div>
      )}

      {/* Tablo Çerçevesi */}
      <div className="bg-surface rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {error ? (
          <div className="p-6">
            <ErrorState
              title="Veriler Yüklenemedi"
              message={error.message || 'Sunucudan tablo verileri alınırken bir hata oluştu.'}
              onRetry={onRetry}
              retryLabel="Yeniden Dene"
            />
          </div>
        ) : isLoading && data.length === 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80" aria-busy="true" aria-label="Tablo verileri yükleniyor">
            <div className="bg-elevated px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
              ))}
            </div>
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="px-4 py-3 grid grid-cols-6 gap-4 items-center animate-pulse"
              >
                <div className="h-3.5 w-20 bg-slate-100 dark:bg-slate-800 rounded col-span-1" />
                <div className="h-3.5 w-44 max-w-full bg-slate-100 dark:bg-slate-800 rounded col-span-2" />
                <div className="h-3.5 w-24 bg-slate-100 dark:bg-slate-800 rounded col-span-1" />
                <div className="h-5 w-20 bg-slate-100 dark:bg-slate-800 rounded-full col-span-1" />
                <div className="h-3.5 w-16 ml-auto bg-slate-100 dark:bg-slate-800 rounded col-span-1" />
              </div>
            ))}
          </div>
        ) : renderedRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={emptyTitle}
              description={emptyDescription}
              actionLabel={activeFilters.length > 0 && onClearAllFilters ? 'Filtreleri Sıfırla' : undefined}
              onAction={activeFilters.length > 0 && onClearAllFilters ? onClearAllFilters : undefined}
            />
            {emptyAction && <div className="mt-3 flex justify-center">{emptyAction}</div>}
          </div>
        ) : (
          <div
            ref={tableContainerRef}
            tabIndex={0}
            aria-label={`${tableId} veri tablosu`}
            onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 2)}
            onKeyDown={(e) => {
              const target = e.target as HTMLElement;
              if (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT'
              ) {
                return;
              }
              if (renderedRows.length === 0) return;

              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && enableRowSelection) {
                e.preventDefault();
                const allSelected: RowSelectionState = {};
                renderedRows.forEach((r) => {
                  allSelected[r.id] = true;
                });
                setRowSelection(allSelected);
                return;
              }

              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const currentIdx =
                  focusedRowIdx >= 0 && focusedRowIdx < renderedRows.length
                    ? focusedRowIdx
                    : activeRowId
                      ? renderedRows.findIndex((r) => r.id === activeRowId)
                      : -1;
                const nextIdx =
                  e.key === 'ArrowDown'
                    ? Math.min(renderedRows.length - 1, currentIdx + 1)
                    : Math.max(0, currentIdx <= 0 ? 0 : currentIdx - 1);
                setFocusedRowIdx(nextIdx);
                lastAnchorIdxRef.current = nextIdx;
                const targetRow = renderedRows[nextIdx];
                if (targetRow) {
                  onRowClick?.(targetRow.original);
                  const rowEl = tableContainerRef.current?.querySelector(
                    `tr[data-row-index="${nextIdx}"]`
                  ) as HTMLElement | null;
                  rowEl?.scrollIntoView({ block: 'nearest' });
                }
                return;
              }

              const activeIdx =
                focusedRowIdx >= 0 && focusedRowIdx < renderedRows.length
                  ? focusedRowIdx
                  : activeRowId
                    ? renderedRows.findIndex((r) => r.id === activeRowId)
                    : -1;
              if (activeIdx < 0) return;
              const activeRow = renderedRows[activeIdx];
              if (!activeRow) return;

              if (e.key === ' ' && enableRowSelection) {
                e.preventDefault();
                activeRow.toggleSelected();
              } else if (e.key === 'Enter') {
                e.preventDefault();
                onRowDoubleClick?.(activeRow.original);
              } else if (e.key === 'F2' && onRowEdit) {
                e.preventDefault();
                onRowEdit(activeRow.original);
              } else if (e.key === 'Delete' && onRowDelete) {
                e.preventDefault();
                onRowDelete(activeRow.original);
              } else if (
                (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) &&
                getRowContextMenuItems
              ) {
                e.preventDefault();
                const rowEl = tableContainerRef.current?.querySelector(
                  `tr[data-row-index="${activeIdx}"]`
                ) as HTMLElement | null;
                const rect = rowEl?.getBoundingClientRect();
                setContextMenuState({
                  isOpen: true,
                  x: rect ? rect.left + 48 : 200,
                  y: rect ? rect.bottom - 4 : 200,
                  items: getRowContextMenuItems(activeRow.original),
                });
              }
            }}
            className={`overflow-auto ${maxHeightClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40`}
          >
            <table className="w-full text-left border-collapse">
              <thead
                className={`bg-elevated border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 transition-shadow duration-150 ${
                  isScrolled ? 'shadow-sm' : ''
                }`}
              >
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => {
                      const colMeta = header.column.columnDef.meta as
                        | { align?: 'left' | 'right' | 'center'; numeric?: boolean }
                        | undefined;
                      const alignClass =
                        header.id === '__select__'
                          ? 'w-10 text-center'
                          : colMeta?.align === 'right' || colMeta?.numeric
                          ? 'text-right'
                          : colMeta?.align === 'center'
                          ? 'text-center'
                          : '';
                      return (
                        <th
                          key={header.id}
                          style={{
                            width: header.getSize() !== 150 ? header.getSize() : undefined,
                          }}
                          className={`relative px-3.5 py-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider select-none ${alignClass}`}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getCanResize() && (
                            <div
                              onMouseDown={header.getResizeHandler()}
                              onTouchStart={header.getResizeHandler()}
                              onClick={(e) => e.stopPropagation()}
                              className={`absolute right-0 top-1.5 bottom-1.5 w-1 cursor-col-resize rounded hover:bg-teal-500 transition-colors ${
                                header.column.getIsResizing() ? 'bg-teal-600' : 'bg-transparent'
                              }`}
                              title="Sütun genişliğini ayarla"
                            />
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-[13px]">
                {renderedRows.map((row, rowIdx) => {
                  const isActiveRow =
                    (activeRowId != null && row.id === activeRowId) || focusedRowIdx === rowIdx;
                  return (
                  <tr
                    key={row.id}
                    data-row-index={rowIdx}
                    data-active-row={isActiveRow ? 'true' : undefined}
                    onMouseEnter={() => onRowHover?.(row.original)}
                    onMouseLeave={() => onRowHoverCancel?.()}
                    onContextMenu={(e) => {
                      if (!getRowContextMenuItems) return;
                      e.preventDefault();
                      setFocusedRowIdx(rowIdx);
                      lastAnchorIdxRef.current = rowIdx;
                      onRowClick?.(row.original);
                      setContextMenuState({
                        isOpen: true,
                        x: e.clientX,
                        y: e.clientY,
                        items: getRowContextMenuItems(row.original),
                      });
                    }}
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, select, textarea, label')) return;

                      if (enableRowSelection && e.shiftKey && lastAnchorIdxRef.current >= 0) {
                        const start = Math.min(lastAnchorIdxRef.current, rowIdx);
                        const end = Math.max(lastAnchorIdxRef.current, rowIdx);
                        const rangeSelection: RowSelectionState = e.ctrlKey || e.metaKey ? { ...rowSelection } : {};
                        for (let i = start; i <= end; i++) {
                          rangeSelection[renderedRows[i].id] = true;
                        }
                        setRowSelection(rangeSelection);
                        setFocusedRowIdx(rowIdx);
                        return;
                      }

                      if (enableRowSelection && (e.ctrlKey || e.metaKey)) {
                        row.toggleSelected();
                        setFocusedRowIdx(rowIdx);
                        lastAnchorIdxRef.current = rowIdx;
                        return;
                      }

                      setFocusedRowIdx(rowIdx);
                      lastAnchorIdxRef.current = rowIdx;
                      if (onRowClick) onRowClick(row.original);
                    }}
                    onDoubleClick={(e) => {
                      if (!onRowDoubleClick) return;
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, select, textarea, label')) return;
                      onRowDoubleClick(row.original);
                    }}
                    className={`transition-colors duration-100 ${
                      row.getIsSelected()
                        ? 'bg-teal-50/70 dark:bg-teal-950/40'
                        : isActiveRow
                          ? 'bg-teal-50/40 dark:bg-teal-950/25 ring-1 ring-inset ring-teal-500/35'
                          : 'hover:bg-subtle/70'
                    } ${onRowClick || onRowDoubleClick ? 'cursor-pointer' : ''}`}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const colMeta = cell.column.columnDef.meta as
                        | { align?: 'left' | 'right' | 'center'; numeric?: boolean }
                        | undefined;
                      const cellAlign =
                        cell.column.id === '__select__'
                          ? 'text-center'
                          : colMeta?.align === 'right' || colMeta?.numeric
                          ? 'text-right tabular-nums'
                          : colMeta?.align === 'center'
                          ? 'text-center'
                          : '';
                      return (
                        <td
                          key={cell.id}
                          colSpan={visibleColCount === 0 ? 1 : undefined}
                          className={`${cellPad} align-middle ${cellAlign}`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Sayfalama Alt Çubuğu */}
        {effectiveTotalCount > 0 && (
          <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center gap-2">
              <span>Sayfa başına:</span>
              <select
                aria-label="Sayfa başına kayıt sayısı"
                value={activePageSize}
                onChange={(e) => {
                  const nextSize = Number(e.target.value);
                  if (manualPagination) {
                    onPageSizeChange?.(nextSize);
                  } else {
                    setInternalPagination({ pageIndex: 0, pageSize: nextSize });
                  }
                }}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
              >
                {pageSizeOptions.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
              <span className="text-slate-400">|</span>
              <span className="tabular-nums">
                {effectiveTotalCount <= 999
                  ? `Toplam ${effectiveTotalCount} kayıt`
                  : `Toplam ${formatNumber(effectiveTotalCount)} kayıt`}
                {' • '}
                Sayfa <strong>{activePageIndex + 1}</strong> / {Math.max(1, effectiveTotalPages)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                aria-label="Önceki sayfa"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Önceki Sayfa"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                aria-label="Sonraki sayfa"
                className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Sonraki Sayfa"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ContextMenu
        isOpen={contextMenuState.isOpen}
        x={contextMenuState.x}
        y={contextMenuState.y}
        items={contextMenuState.items}
        onClose={() => setContextMenuState((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
