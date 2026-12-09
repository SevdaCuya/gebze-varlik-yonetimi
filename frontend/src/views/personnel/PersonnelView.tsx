import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  Search,
  Phone,
  Mail,
  Package,
  UserPlus,
  Pencil,
  Trash2,
  AlertTriangle,
  FileSpreadsheet,
  FileCheck,
} from 'lucide-react';
import { personnelService } from '../../services/personnelService';
import { hierarchyService } from '../../services/hierarchyService';
import { assignmentService } from '../../services/assignmentService';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/Badge';
import { DataTable } from '../../components/common/DataTable';
import { SplitPane } from '../../components/common/SplitPane';
import type { ContextMenuItem } from '../../components/common/ContextMenu';
import { buildCsvFromRecords, type ActiveFilterChip } from '../../components/common/dataTableUtils';
import { Personnel } from '../../types/personnel';
import { Department } from '../../types/hierarchy';
import { PageResponse } from '../../types/api';
import { PersonnelFormModal } from './PersonnelFormModal';
import { PersonnelImportModal } from './PersonnelImportModal';
import { PersonnelClearanceModal } from './PersonnelClearanceModal';

export const PersonnelView: React.FC = () => {
  const { user } = useAuth();
  const { isPreviewOpen, setPreviewOpen } = useWorkspace();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlPage = Math.max(0, parseInt(searchParams.get('page') || '0', 10));
  const urlSize = Math.min(200, Math.max(1, parseInt(searchParams.get('size') || '20', 10)));
  const urlDept = searchParams.get('dept') || '';
  const urlQ = searchParams.get('q') || '';
  const urlSort = searchParams.get('sort') || '';

  const [searchInput, setSearchInput] = useState(urlQ);
  const [debouncedQ, setDebouncedQ] = useState(urlQ);
  const [selectedPersonnel, setSelectedPersonnel] = useState<Personnel | null>(null);
  const [previewPersonnel, setPreviewPersonnel] = useState<Personnel | null>(null);

  // Modallar
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [personnelToEdit, setPersonnelToEdit] = useState<Personnel | null>(null);
  const [personnelToDelete, setPersonnelToDelete] = useState<Personnel | null>(null);
  const [clearancePersonnel, setClearancePersonnel] = useState<Personnel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canManage = user?.role === 'ADMIN' || user?.role === 'DEPT_MANAGER';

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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput);
      if (searchInput !== urlQ) {
        updateParams({ q: searchInput || undefined, page: 0 });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // 1. Müdürlükler listesi (filtre select için)
  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
  });

  // 2. Personel listesi query
  const { data: pageData, isLoading, isFetching, error, refetch } = useQuery<PageResponse<Personnel>>({
    queryKey: ['personnel', urlDept, urlPage, urlSize, debouncedQ, urlSort],
    queryFn: () =>
      personnelService.getAll({
        departmentId: urlDept ? Number(urlDept) : undefined,
        query: debouncedQ || undefined,
        page: urlPage,
        size: urlSize,
        sort: urlSort || undefined,
      }),
    placeholderData: keepPreviousData,
  });

  const personnelList = useMemo(() => pageData?.items || [], [pageData]);
  const total = pageData?.total || 0;
  const totalPages = pageData?.totalPages || 0;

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
    return chips;
  }, [urlQ, urlDept, departments]);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    updateParams({ q: undefined, dept: undefined, page: 0 });
  };

  const handleExportCsv = () => {
    const csv = buildCsvFromRecords(
      personnelList.map((p) => ({
        sicilNo: p.registrationNumber,
        adSoyad: p.fullName,
        unvan: p.title || '',
        mudurluk: p.departmentName || '',
        altBirim: p.subUnitName || '',
        oda: p.roomNumber || '',
        telefon: p.phone || '',
        eposta: p.email || '',
        durum: p.isActive ? 'Aktif' : 'Pasif',
      })),
      [
        { key: 'sicilNo', header: 'Sicil No' },
        { key: 'adSoyad', header: 'Ad Soyad' },
        { key: 'unvan', header: 'Unvan' },
        { key: 'mudurluk', header: 'Müdürlük' },
        { key: 'altBirim', header: 'Alt Birim' },
        { key: 'oda', header: 'Oda' },
        { key: 'telefon', header: 'Telefon' },
        { key: 'eposta', header: 'E-posta' },
        { key: 'durum', header: 'Durum' },
      ]
    );
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gebze-personel-listesi.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo<ColumnDef<Personnel, unknown>[]>(
    () => [
      {
        accessorKey: 'registrationNumber',
        header: 'Sicil No',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold text-gebze-navy bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded whitespace-nowrap">
            {row.original.registrationNumber}
          </span>
        ),
      },
      {
        accessorKey: 'fullName',
        header: 'Ad Soyad / Görevi',
        cell: ({ row }) => (
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
              {row.original.fullName}
            </div>
            <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
              {row.original.title || 'Personel'}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'departmentName',
        header: 'Müdürlük & Birim',
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              {row.original.departmentName || '-'}
            </div>
            {row.original.subUnitName && (
              <div className="text-slate-500 text-[11px]">{row.original.subUnitName}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'roomNumber',
        header: 'Oda / Lokasyon',
        cell: ({ row }) => (
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {row.original.roomNumber ? (
              <span>
                Oda {row.original.roomNumber} {row.original.roomName ? `(${row.original.roomName})` : ''}
              </span>
            ) : (
              <span className="text-slate-600 dark:text-slate-400 italic">Oda Tanımsız</span>
            )}
          </div>
        ),
      },
      {
        id: 'contact',
        header: 'İletişim',
        cell: ({ row }) => (
          <div className="space-y-0.5 text-[11px]">
            {row.original.phone && (
              <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Phone className="w-3 h-3 text-slate-400" />
                {row.original.phone}
              </div>
            )}
            {row.original.email && (
              <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Mail className="w-3 h-3 text-slate-400" />
                {row.original.email}
              </div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'isActive',
        header: 'Durum',
        cell: ({ row }) => (
          <StatusBadge status={row.original.isActive ? 'Aktif' : 'Pasif'} />
        ),
      },
      {
        id: 'actions',
        header: () => <div className="text-center">İşlemler</div>,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedPersonnel(p)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap"
                title="Zimmetli Varlıkları Gör"
              >
                <Package className="w-3.5 h-3.5" />
                Zimmetleri Gör
              </button>
              <button
                type="button"
                onClick={() => setClearancePersonnel(p)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap"
                title="İlişik Kesme Belgesi (A4 Çıktı)"
              >
                <FileCheck className="w-3.5 h-3.5" />
                İlişik Kesme
              </button>
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonnelToEdit(p);
                      setIsFormOpen(true);
                    }}
                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title="Personeli Düzenle"
                    aria-label="Personeli Düzenle"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersonnelToDelete(p)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Personeli Sil (Pasife Al)"
                    aria-label="Personeli Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [canManage]
  );

  // 3. Seçili personelin zimmet kayıtları (personnelId filtresi ile)
  const { data: assignmentsData } = useQuery({
    queryKey: ['personnel-assignments', selectedPersonnel?.id],
    queryFn: () => assignmentService.getAll({ personnelId: selectedPersonnel!.id, size: 200 }),
    enabled: selectedPersonnel != null,
  });
  const assignedList = assignmentsData?.items || [];

  const handleDelete = async () => {
    if (!personnelToDelete) return;
    setIsDeleting(true);
    try {
      await personnelService.delete(personnelToDelete.id);
      showToast(`'${personnelToDelete.fullName}' personeli başarıyla pasife alındı.`);
      queryClient.invalidateQueries({ queryKey: ['personnel'] });
      setPersonnelToDelete(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Personel silinirken hata oluştu.';
      showToast(msg, 'warning');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Personel Yönetimi"
        description={`Gebze Belediyesi çalışanları, birim dağılımları ve zimmet takip listesi (${total} kişi)`}
        actions={
          canManage ? (
            <>
              <button
                type="button"
                id="btn-open-personnel-form"
                onClick={() => {
                  setPersonnelToEdit(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                Yeni Personel Ekle
              </button>

              <button
                type="button"
                id="btn-open-personnel-import"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand-900 text-white text-xs font-semibold hover:bg-brand-800 transition-colors shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4 text-teal-400" />
                Toplu İçe Aktar (Excel)
              </button>
            </>
          ) : undefined
        }
      />

      {/* Ana / Detay Bölünmüş Panel */}
      <SplitPane
        paneId="personnel"
        isRightOpen={isPreviewOpen}
        onCloseRight={() => setPreviewOpen(false)}
        rightTitle={previewPersonnel ? previewPersonnel.fullName : 'Personel Önizleme'}
        left={
          <DataTable<Personnel>
            tableId="personnel"
            data={personnelList}
            columns={columns}
            isLoading={isLoading}
            isFetching={isFetching}
            error={error as Error | null}
            onRetry={() => refetch()}
            emptyTitle="Personel Kaydı Bulunamadı"
            emptyDescription="Arama kriterlerinize uygun personel bulunamadı."
            toolbarLeft={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-search-input="true"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Ad, unvan, sicil no ara..."
                    className="w-full h-8 pl-8 pr-3 text-xs bg-surface border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                </div>
                <select
                  aria-label="Müdürlük filtresi"
                  value={urlDept}
                  onChange={(e) => updateParams({ dept: e.target.value || undefined, page: 0 })}
                  className="h-8 text-xs bg-surface border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                >
                  <option value="">Tüm Müdürlükler ({departments.length})</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            }
            manualPagination
            pageIndex={urlPage}
            pageSize={urlSize}
            totalCount={total}
            totalPages={totalPages}
            pageSizeOptions={[10, 20, 50, 100]}
            onPageChange={(nextPage) => updateParams({ page: nextPage })}
            onPageSizeChange={(nextSize) => updateParams({ size: nextSize, page: 0 })}
            getRowId={(r) => String(r.id)}
            onExportCsv={handleExportCsv}
            csvExportFileName="gebze-personel.csv"
            activeFilters={activeFilters}
            onClearAllFilters={handleResetFilters}
            currentFilterState={{ q: urlQ, dept: urlDept }}
            onApplySavedFilter={(f) => {
              setSearchInput(f.q || '');
              setDebouncedQ(f.q || '');
              updateParams({ q: f.q || undefined, dept: f.dept || undefined, page: 0 });
            }}
            activeRowId={previewPersonnel ? String(previewPersonnel.id) : null}
            onRowClick={(p) => {
              setPreviewPersonnel(p);
              setPreviewOpen(true);
            }}
            onRowDoubleClick={(p) => setSelectedPersonnel(p)}
            onRowEdit={
              canManage
                ? (p) => {
                    setPersonnelToEdit(p);
                    setIsFormOpen(true);
                  }
                : undefined
            }
            onRowDelete={canManage ? (p) => setPersonnelToDelete(p) : undefined}
            getRowContextMenuItems={(p): ContextMenuItem[] => [
              {
                id: 'open-assignments',
                label: 'Zimmetli Varlıkları Aç',
                shortcut: 'Enter',
                icon: <Package className="w-3.5 h-3.5" />,
                onSelect: () => setSelectedPersonnel(p),
              },
              {
                id: 'clearance',
                label: 'İlişik Kesme Belgesi',
                icon: <FileCheck className="w-3.5 h-3.5" />,
                onSelect: () => setClearancePersonnel(p),
              },
              { id: 'sep-p1', type: 'separator' },
              {
                id: 'edit-p',
                label: 'Personeli Düzenle',
                shortcut: 'F2',
                icon: <Pencil className="w-3.5 h-3.5" />,
                disabled: !canManage,
                disabledReason: 'Personel düzenleme yetkiniz yok',
                onSelect: () => {
                  setPersonnelToEdit(p);
                  setIsFormOpen(true);
                },
              },
              {
                id: 'delete-p',
                label: 'Pasife Al',
                shortcut: 'Del',
                danger: true,
                icon: <Trash2 className="w-3.5 h-3.5" />,
                disabled: !canManage,
                disabledReason: 'Personel silme yetkiniz yok',
                onSelect: () => setPersonnelToDelete(p),
              },
            ]}
          />
        }
        right={
          (() => {
            const active = previewPersonnel || personnelList[0] || null;
            if (!active) {
              return (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Önizlemek için listeden bir personel satırı seçin.
                </div>
              );
            }
            return (
              <div className="space-y-3 text-xs">
                <div className="space-y-1 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-subtle border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                      Sicil: {active.registrationNumber}
                    </span>
                    <StatusBadge status={active.isActive ? 'Aktif' : 'Pasif'} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    {active.fullName}
                  </h3>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {active.title || 'Belediye Personeli'}
                  </div>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-[11.5px]">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Müdürlük / Birim</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {active.departmentName || '-'}
                      {active.subUnitName ? ` / ${active.subUnitName}` : ''}
                    </dd>
                  </div>
                  {active.roomNumber && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Oda</dt>
                      <dd className="font-medium text-slate-800 dark:text-slate-200">
                        {active.roomNumber} {active.roomName ? `(${active.roomName})` : ''}
                      </dd>
                    </div>
                  )}
                  {active.phone && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Telefon</dt>
                      <dd className="font-mono text-slate-700 dark:text-slate-300">{active.phone}</dd>
                    </div>
                  )}
                  {active.email && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">E-posta</dt>
                      <dd className="text-slate-700 dark:text-slate-300 truncate">{active.email}</dd>
                    </div>
                  )}
                </dl>

                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPersonnel(active)}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold transition-colors"
                  >
                    Zimmetli Varlıklar
                  </button>
                  <button
                    type="button"
                    onClick={() => setClearancePersonnel(active)}
                    className="px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    İlişik Kesme
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setPersonnelToEdit(active);
                        setIsFormOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-subtle hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      Düzenle
                    </button>
                  )}
                </div>
              </div>
            );
          })()
        }
      />

      {/* Personele Zimmetli Varlıklar Çekmecesi */}
      <Modal
        isOpen={selectedPersonnel != null}
        onClose={() => setSelectedPersonnel(null)}
        title={selectedPersonnel ? `${selectedPersonnel.fullName}` : 'Personel Zimmetleri'}
        subtitle={selectedPersonnel ? `Sicil: ${selectedPersonnel.registrationNumber} • ${selectedPersonnel.departmentName || ''}` : ''}
        maxWidth="2xl"
        variant="drawer"
      >
        {selectedPersonnel && (
          <div className="space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-500">Görevi:</span>{' '}
                <strong className="text-slate-800">{selectedPersonnel.title || 'Personel'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Müdürlük:</span>{' '}
                <strong className="text-slate-800">{selectedPersonnel.departmentName || '-'}</strong>
              </div>
              {selectedPersonnel.roomNumber && (
                <div>
                  <span className="text-slate-500">Oda:</span>{' '}
                  <strong className="text-slate-800">{selectedPersonnel.roomNumber}</strong>
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2">
                Personele Zimmetli Varlıklar ({assignedList.length})
              </h4>
              <div
                tabIndex={0}
                aria-label="Personele zimmetli varlıklar tablosu"
                className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold uppercase sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Belge No</th>
                      <th className="py-2 px-3">Varlık Kodu</th>
                      <th className="py-2 px-3">Demirbaş Adı</th>
                      <th className="py-2 px-3">Konum</th>
                      <th className="py-2 px-3 text-right">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assignedList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          Bu personele tahsis edilmiş zimmetli demirbaş bulunmuyor.
                        </td>
                      </tr>
                    ) : (
                      assignedList.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-slate-600">{item.documentNo}</td>
                          <td className="py-2 px-3 font-mono font-semibold text-gebze-navy">{item.assetCode}</td>
                          <td className="py-2 px-3 font-medium text-slate-900">{item.assetName}</td>
                          <td className="py-2 px-3 text-slate-600">{item.location || '-'}</td>
                          <td className="py-2 px-3 text-right">
                            <StatusBadge status={item.status} />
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

      {/* Personel Ekle / Düzenle Modalı */}
      <PersonnelFormModal
        isOpen={isFormOpen}
        personnelToEdit={personnelToEdit}
        onClose={() => {
          setIsFormOpen(false);
          setPersonnelToEdit(null);
        }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['personnel'] });
        }}
      />

      {/* Toplu Personel İçe Aktarma Modalı */}
      <PersonnelImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['personnel'] });
        }}
      />

      {/* Personel İlişik Kesme Belgesi Modalı */}
      <PersonnelClearanceModal
        isOpen={clearancePersonnel != null}
        onClose={() => setClearancePersonnel(null)}
        personnel={clearancePersonnel}
      />

      {/* Personel Silme Onay Modalı */}
      <Modal
        isOpen={personnelToDelete != null}
        onClose={() => setPersonnelToDelete(null)}
        title="Personeli Pasife Al"
        maxWidth="md"
      >
        {personnelToDelete && (
          <div className="space-y-4">
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800 space-y-1">
                <div className="font-semibold text-rose-900">
                  Personeli silmek istediğinize emin misiniz?
                </div>
                <div>
                  <strong>{personnelToDelete.fullName}</strong> ({personnelToDelete.registrationNumber}) personeli pasife alınacaktır.
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPersonnelToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
              >
                {isDeleting ? 'Siliniyor...' : 'Evet, Pasife Al'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
