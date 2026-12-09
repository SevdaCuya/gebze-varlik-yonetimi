import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/common/FormField';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useFormGuard } from '../../hooks/useFormGuard';
import { assetService } from '../../services/assetService';
import { hierarchyService } from '../../services/hierarchyService';
import { personnelService } from '../../services/personnelService';
import { tasinirCodeService } from '../../services/tasinirCodeService';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';
import {
  Asset,
  AssetRequest,
  AssetComponentRequest,
  COMPONENT_TYPE_OPTIONS,
  getPresetsForCategory,
} from '../../types/asset';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { Cpu, Plus, RefreshCw, Save, Sparkles, Trash2 } from 'lucide-react';

const optionalNumber = z.preprocess(
  (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? null : Number(val)),
  z.number().nullable().optional()
);

const optionalPositiveNumber = z.preprocess(
  (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? 0 : Number(val)),
  z.number().min(0, 'Tahmini değer 0 veya daha büyük olmalıdır.').nullable().optional()
);

const assetSchema = z.object({
  code: z.string().optional(),
  name: z.string().min(2, 'Varlık adı en az 2 karakter olmalıdır.'),
  category: z.string().min(1, 'Kategori seçimi zorunludur.'),
  categoryId: optionalNumber,
  departmentId: optionalNumber,
  subUnitId: optionalNumber,
  buildingId: optionalNumber,
  floorId: optionalNumber,
  roomId: optionalNumber,
  brandModel: z.string().optional(),
  serialNumber: z.string().optional(),
  barcode: z.string().optional(),
  tifCode: z.string().optional(),
  condition: z.string().default('Çok İyi'),
  estimatedValue: optionalPositiveNumber,
  acquisitionDate: z.string().optional(),
  warrantyEndDate: z.string().optional(),
  supplier: z.string().optional(),
  assignee: z.string().optional(),
  notes: z.string().optional(),
});

type AssetFormValues = z.infer<typeof assetSchema>;

interface AssetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetToEdit?: Asset | null;
  onSuccess: (savedAsset: Asset) => void;
}

export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  isOpen,
  onClose,
  assetToEdit,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isEdit = Boolean(assetToEdit);

  // Initial components state for newly created assets (Laptop RAM, SSD, GPU, Battery, etc.)
  const [initialComponents, setInitialComponents] = useState<AssetComponentRequest[]>([]);

  // Lookups Queries
  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
    enabled: isOpen,
  });

  const { data: buildings = [] } = useQuery({
    queryKey: ['buildings'],
    queryFn: hierarchyService.getBuildings,
    enabled: isOpen,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: hierarchyService.getCategories,
    enabled: isOpen,
  });

  const loadPersonnelOptions = async (query: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await personnelService.getAll({ q: query || undefined, size: 10 });
    return res.items.map((p) => ({
      id: p.fullName,
      label: p.fullName,
      subLabel: `${p.title || 'Personel'} • ${p.departmentName || ''}`,
      badge: p.registrationNumber,
    }));
  };

  const loadTasinirCodeOptions = async (query: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await tasinirCodeService.search({ q: query || undefined, size: 15 });
    return res.items.map((tc) => ({
      id: tc.fullCode,
      label: `${tc.fullCode} — ${tc.name}`,
      subLabel: tc.fullPath || tc.accountGroup,
      badge: tc.accountCode,
    }));
  };

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AssetFormValues>({
    resolver: zodResolver(assetSchema),
    defaultValues: {
      condition: 'Çok İyi',
      estimatedValue: 0,
      acquisitionDate: new Date().toISOString().split('T')[0],
      departmentId: user?.role === 'DEPT_MANAGER' ? (user.departmentId || null) : null,
    },
  });

  const selectedCategory = watch('category');
  const selectedDeptId = watch('departmentId');
  const selectedBuildingId = watch('buildingId');
  const selectedFloorId = watch('floorId');

  // SubUnits cascade
  const { data: subUnits = [] } = useQuery({
    queryKey: ['sub-units', selectedDeptId],
    queryFn: () => hierarchyService.getSubUnits(selectedDeptId ? Number(selectedDeptId) : undefined),
    enabled: Boolean(isOpen && selectedDeptId),
  });

  // Floors cascade
  const { data: floors = [] } = useQuery({
    queryKey: ['floors', selectedBuildingId],
    queryFn: () => hierarchyService.getFloors(selectedBuildingId ? Number(selectedBuildingId) : undefined),
    enabled: Boolean(isOpen && selectedBuildingId),
  });

  // Rooms cascade
  const { data: rooms = [] } = useQuery({
    queryKey: ['rooms', selectedBuildingId, selectedFloorId],
    queryFn: () =>
      hierarchyService.getRooms({
        buildingId: selectedBuildingId ? Number(selectedBuildingId) : undefined,
        floorId: selectedFloorId ? Number(selectedFloorId) : undefined,
      }),
    enabled: Boolean(isOpen && selectedBuildingId),
  });

  // Prepopulate form when opened / assetToEdit changes
  useEffect(() => {
    if (isOpen) {
      setInitialComponents([]);
      if (assetToEdit) {
        reset({
          code: assetToEdit.code,
          name: assetToEdit.name,
          category: assetToEdit.category || '',
          categoryId: assetToEdit.categoryId || null,
          departmentId: assetToEdit.departmentId || null,
          subUnitId: assetToEdit.subUnitId || null,
          buildingId: assetToEdit.buildingId || null,
          floorId: assetToEdit.floorId || null,
          roomId: assetToEdit.roomId || null,
          brandModel: assetToEdit.brandModel || '',
          serialNumber: assetToEdit.serialNumber || '',
          barcode: assetToEdit.barcode || '',
          tifCode: assetToEdit.tifCode || '',
          condition: assetToEdit.condition || 'Çok İyi',
          estimatedValue: assetToEdit.estimatedValue || 0,
          acquisitionDate: assetToEdit.acquisitionDate || '',
          warrantyEndDate: assetToEdit.warrantyEndDate || '',
          supplier: assetToEdit.supplier || '',
          assignee: assetToEdit.assignee || '',
          notes: assetToEdit.notes || '',
        });
      } else {
        reset({
          code: '',
          name: '',
          category: '',
          categoryId: null,
          departmentId: user?.role === 'DEPT_MANAGER' ? (user.departmentId || null) : null,
          subUnitId: null,
          buildingId: null,
          floorId: null,
          roomId: null,
          brandModel: '',
          serialNumber: '',
          barcode: '',
          tifCode: '',
          condition: 'Çok İyi',
          estimatedValue: 0,
          acquisitionDate: new Date().toISOString().split('T')[0],
          warrantyEndDate: '',
          supplier: '',
          assignee: '',
          notes: '',
        });
      }
    }
  }, [isOpen, assetToEdit, user, reset]);

  const handleLoadCategoryPresets = (catName?: string) => {
    const presets = getPresetsForCategory(catName ?? selectedCategory);
    setInitialComponents(
      presets.map((p) => ({
        componentType: p.componentType,
        componentName: '',
        slotOrPosition: p.slotOrPosition,
        brandModel: '',
        serialNumber: '',
        condition: 'Çok İyi',
      }))
    );
  };

  const handleAddEmptyComponentRow = () => {
    setInitialComponents((prev) => [
      ...prev,
      {
        componentType: 'RAM / Bellek',
        componentName: '',
        slotOrPosition: `Slot ${prev.length + 1}`,
        brandModel: '',
        serialNumber: '',
        condition: 'Çok İyi',
      },
    ]);
  };

  const handleUpdateComponentRow = (idx: number, field: keyof AssetComponentRequest, value: string) => {
    setInitialComponents((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveComponentRow = (idx: number) => {
    setInitialComponents((prev) => prev.filter((_, i) => i !== idx));
  };

  const onSubmit = async (data: AssetFormValues) => {
    try {
      const validComponents = initialComponents.filter(
        (c) => c.componentType.trim() !== '' && c.componentName.trim() !== ''
      );

      const payload: AssetRequest = {
        code: data.code?.trim() || undefined,
        name: data.name.trim(),
        category: data.category.trim(),
        categoryId: data.categoryId ? Number(data.categoryId) : undefined,
        departmentId: data.departmentId ? Number(data.departmentId) : undefined,
        subUnitId: data.subUnitId ? Number(data.subUnitId) : undefined,
        buildingId: data.buildingId ? Number(data.buildingId) : undefined,
        floorId: data.floorId ? Number(data.floorId) : undefined,
        roomId: data.roomId ? Number(data.roomId) : undefined,
        brandModel: data.brandModel?.trim() || undefined,
        serialNumber: data.serialNumber?.trim() || undefined,
        barcode: data.barcode?.trim() || undefined,
        tifCode: data.tifCode?.trim() || undefined,
        condition: data.condition || 'Çok İyi',
        estimatedValue:
          data.estimatedValue !== null && data.estimatedValue !== undefined
            ? Number(data.estimatedValue)
            : 0,
        acquisitionDate: data.acquisitionDate?.trim() || undefined,
        warrantyEndDate: data.warrantyEndDate?.trim() || undefined,
        supplier: data.supplier?.trim() || undefined,
        assignee: data.assignee?.trim() || undefined,
        notes: data.notes?.trim() || undefined,
        initialComponents: !isEdit && validComponents.length > 0 ? validComponents : undefined,
      };

      let result: Asset;
      if (isEdit && assetToEdit) {
        result = await assetService.update(assetToEdit.id, payload);
        showToast(`'${result.name}' varlık kaydı başarıyla güncellendi.`);
      } else {
        result = await assetService.create(payload);
        showToast(
          `'${result.name}' varlık kaydı${validComponents.length > 0 ? ` ve ${validComponents.length} alt bileşeni` : ''} başarıyla oluşturuldu (${result.code}).`
        );
      }
      onSuccess(result);
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Kayıt işlemi sırasında bir hata oluştu.';
      showToast(message, 'warning');
    }
  };

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } = useFormGuard({
    open: isOpen,
    isDirty: isDirty || initialComponents.length > 0,
    isSubmitting,
    onSave: () => {
      void handleSubmit(onSubmit)();
    },
    onClose,
  });

  if (!isOpen) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={requestClose}
        title={isEdit ? `Varlık Kaydını Düzenle (${assetToEdit?.code})` : 'Yeni Varlık Kaydı Ekle'}
        maxWidth="4xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {/* Temel Kimlik */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5">
              1. Temel Kimlik & Taşınır Bilgileri
            </h4>
            {/* Name and Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Varlık Adı"
              htmlFor="asset-form-name"
              required
              error={errors.name?.message}
            >
              {(a11y) => (
                <input
                  id="asset-form-name"
                  type="text"
                  {...register('name')}
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  placeholder="Örn: HP EliteBook 840 G8 Laptop"
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                    errors.name
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30 focus:border-brand-600'
                  }`}
                />
              )}
            </FormField>

            <FormField
              label="Kategori"
              htmlFor="asset-form-category"
              required
              error={errors.category?.message}
            >
              {(a11y) => (
                <select
                  id="asset-form-category"
                  {...register('category')}
                  aria-invalid={a11y['aria-invalid']}
                  aria-describedby={a11y['aria-describedby']}
                  onChange={(e) => {
                    const val = e.target.value;
                    setValue('category', val, { shouldDirty: true, shouldValidate: true });
                    const selectedCat = categories.find((c) => c.name === val);
                    if (selectedCat) setValue('categoryId', selectedCat.id, { shouldDirty: true });
                  }}
                  className={`w-full px-3 py-2 text-sm rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                    errors.category
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-brand-500/30 focus:border-brand-600'
                  }`}
                >
                  <option value="">Kategori Seçin ({categories.length})...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
          </div>

          {/* Code, Barcode, TIF */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField
              label={`Varlık Kodu ${isEdit ? '(Kayıtlı)' : '(Boşsa otomatik üretilir)'}`}
              htmlFor="asset-form-code"
            >
              <input
                id="asset-form-code"
                type="text"
                {...register('code')}
                placeholder="Örn: GBZ-AST-999"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 font-mono"
              />
            </FormField>

            <FormField label="Barkod Numarası" htmlFor="asset-form-barcode">
              <input
                id="asset-form-barcode"
                type="text"
                {...register('barcode')}
                placeholder="Örn: GBZ-869020261234"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 font-mono"
              />
            </FormField>

            <FormField label="Resmi Taşınır (TİF) Hesap Kodu" htmlFor="asset-form-tif" required>
              <AsyncSearchSelect
                id="asset-form-tif"
                placeholder="Taşınır kodu ara (Örn: 255.02, Dizüstü, Yazıcı)..."
                searchPlaceholder="Resmi kod veya malzeme adı yazın..."
                value={watch('tifCode')}
                loadOptions={loadTasinirCodeOptions}
                onChange={(val) => setValue('tifCode', val ? String(val) : '', { shouldValidate: true, shouldDirty: true })}
              />
            </FormField>
          </div>

          </div>

          {/* Section 2: Kurumsal Hiyerarşi & Konum */}
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 pt-1">
            2. Kurumsal Teşkilat & Fiziksel Konum
          </h4>

          {/* Corporate Hierarchy: Department & SubUnit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
            <FormField
              label={`Sorumlu Müdürlük ${user?.role === 'DEPT_MANAGER' ? '(Müdürlüğünüze Sabitli)' : ''}`}
              htmlFor="asset-form-department"
            >
              <select
                id="asset-form-department"
                {...register('departmentId', { valueAsNumber: true })}
                disabled={user?.role === 'DEPT_MANAGER'}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-500"
              >
                <option value="">Müdürlük Seçin ({departments.length})...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Alt Birim / Şeflik" htmlFor="asset-form-subunit">
              <select
                id="asset-form-subunit"
                {...register('subUnitId', { valueAsNumber: true })}
                disabled={!selectedDeptId}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400"
              >
                <option value="">Alt Birim Seçin (Opsiyonel)...</option>
                {subUnits.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {/* Physical Location: Building, Floor, Room */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Hizmet Binası</label>
            <select
              {...register('buildingId', { valueAsNumber: true })}
              onChange={(e) => {
                setValue('buildingId', e.target.value ? Number(e.target.value) : null);
                setValue('floorId', null);
                setValue('roomId', null);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            >
              <option value="">Bina Seçin ({buildings.length})...</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kat</label>
            <select
              {...register('floorId', { valueAsNumber: true })}
              disabled={!selectedBuildingId}
              onChange={(e) => {
                setValue('floorId', e.target.value ? Number(e.target.value) : null);
                setValue('roomId', null);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Kat Seçin...</option>
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.floorName || f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Oda / Ambar</label>
            <select
              {...register('roomId', { valueAsNumber: true })}
              disabled={!selectedBuildingId}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">Oda Seçin...</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Oda {r.roomNumber} - {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Section 3: Teknik & Mali */}
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 pt-1">
          3. Teknik Özellikler, Zimmet & Mali Bilgiler
        </h4>

        {/* Brand/Model, Serial Number, Assignee, Condition */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Marka & Model</label>
            <input
              type="text"
              {...register('brandModel')}
              placeholder="Örn: Dell Latitude 5420"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Seri Numarası</label>
            <input
              type="text"
              {...register('serialNumber')}
              placeholder="Örn: SN-987654321"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Zimmetli Personel</label>
            <AsyncSearchSelect
              placeholder="Atanmamış (Depoda)"
              searchPlaceholder="Personel adı veya sicil no..."
              value={watch('assignee')}
              loadOptions={loadPersonnelOptions}
              onChange={(val) => setValue('assignee', val ? String(val) : '', { shouldValidate: true })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kondisyon</label>
            <select
              {...register('condition')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            >
              <option value="Çok İyi">Çok İyi</option>
              <option value="İyi">İyi</option>
              <option value="Orta">Orta</option>
              <option value="Kötü">Kötü</option>
              <option value="Arızalı">Arızalı</option>
            </select>
          </div>
        </div>

        {/* Value, Acquisition Date, Warranty Date, Supplier */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            label="Tahmini Değer (TL)"
            htmlFor="asset-form-value"
            error={errors.estimatedValue?.message}
          >
            {(a11y) => (
              <input
                id="asset-form-value"
                type="number"
                step="any"
                {...register('estimatedValue', { valueAsNumber: true })}
                aria-invalid={a11y['aria-invalid']}
                aria-describedby={a11y['aria-describedby']}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600"
              />
            )}
          </FormField>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Edinme Tarihi</label>
            <input
              type="date"
              {...register('acquisitionDate')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Garanti Bitiş Tarihi</label>
            <input
              type="date"
              {...register('warrantyEndDate')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tedarikçi Firma</label>
            <input
              type="text"
              {...register('supplier')}
              placeholder="Örn: DMO / Teknoloji A.Ş."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Initial Hardware / Sub-Components Section (For New Asset Creation) */}
        {!isEdit && (
          <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-indigo-600" />
                  Cihaz İçi Donanım & Alt Bileşenler (RAM, SSD, Ekran Kartı, Akü, Modül vb.)
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Cihazın içindeki parçaları şimdiden tanımlayabilirsiniz. Daha sonra zimmetteyken bileşen yükseltmesi (Örn: 8 GB RAM ➔ 16 GB RAM) yapılabilir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleLoadCategoryPresets(selectedCategory)}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white text-indigo-700 border border-indigo-300 hover:bg-indigo-50 transition-colors shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                  Kategori Şablonunu Yükle
                </button>
                <button
                  type="button"
                  onClick={handleAddEmptyComponentRow}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Parça / Bileşen Ekle
                </button>
              </div>
            </div>

            {initialComponents.length === 0 ? (
              <div className="text-center py-3 px-4 bg-white/80 rounded-lg border border-dashed border-indigo-200 text-xs text-slate-500">
                Henüz alt bileşen eklenmedi. Laptop/Bilgisayar, Araç, Yazıcı veya Kamera gibi cihazların iç donanımlarını eklemek için{' '}
                <button
                  type="button"
                  onClick={() => handleLoadCategoryPresets(selectedCategory)}
                  className="text-indigo-700 font-semibold underline hover:text-indigo-900"
                >
                  Kategori Şablonunu Yükle
                </button>{' '}
                veya <strong>Parça / Bileşen Ekle</strong> butonuna tıklayın.
              </div>
            ) : (
              <div className="space-y-2">
                {initialComponents.map((comp, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-lg border border-indigo-100 shadow-2xs"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Bileşen Türü
                      </label>
                      <select
                        value={comp.componentType}
                        onChange={(e) => handleUpdateComponentRow(idx, 'componentType', e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:border-indigo-600"
                      >
                        {COMPONENT_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Özellik / Kapasite / Model Tanımı *
                      </label>
                      <input
                        type="text"
                        value={comp.componentName}
                        onChange={(e) => handleUpdateComponentRow(idx, 'componentName', e.target.value)}
                        placeholder="Örn: 8 GB DDR4 3200MHz RAM / 512 GB SSD"
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Yuva / Slot
                      </label>
                      <input
                        type="text"
                        value={comp.slotOrPosition || ''}
                        onChange={(e) => handleUpdateComponentRow(idx, 'slotOrPosition', e.target.value)}
                        placeholder="Örn: Slot 1"
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Parça Seri No / Marka
                      </label>
                      <input
                        type="text"
                        value={comp.serialNumber || ''}
                        onChange={(e) => handleUpdateComponentRow(idx, 'serialNumber', e.target.value)}
                        placeholder="Örn: Kingston / SN-12"
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:border-indigo-600 font-mono"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={() => handleRemoveComponentRow(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Satırı Kaldır"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Notes */}
        <FormField label="Açıklama & Notlar" htmlFor="asset-form-notes">
          <textarea
            id="asset-form-notes"
            {...register('notes')}
            rows={2}
            placeholder="Varlık ile ilgili teknik ve idari notlar..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-600"
          />
        </FormField>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 px-5 sm:px-6 py-3.5 bg-surface/95 backdrop-blur-[2px] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 z-10">
          <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
            Hızlı kaydet: <kbd className="px-1.5 py-0.5 bg-subtle border border-slate-200 dark:border-slate-700 rounded font-mono">Ctrl+S</kbd>
          </span>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={requestClose}
              className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-subtle transition-colors"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center px-5 py-2 text-sm font-semibold rounded-lg bg-brand-700 text-white hover:bg-brand-800 shadow-sm transition-colors disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {isEdit ? 'Değişiklikleri Kaydet' : 'Varlığı Kaydet'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </Modal>

    <ConfirmDialog
      isOpen={showDiscardConfirm}
      onClose={cancelDiscard}
      onConfirm={confirmDiscard}
      variant="warning"
      title="Kaydedilmemiş Değişiklikler Var"
      description="Varlık formunda yaptığınız değişiklikler henüz kaydedilmedi. Çıkmak istediğinize emin misiniz?"
      confirmLabel="Değişiklikleri At ve Kapat"
      cancelLabel="Düzenlemeye Dön"
    />
    </>
  );
};
