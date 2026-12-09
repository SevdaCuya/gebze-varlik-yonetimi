import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/Badge';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { formatCurrency, formatDateTime } from '../../components/common/formatters';
import { assetService } from '../../services/assetService';
import {
  Asset,
  AssetComponent,
  COMPONENT_TYPE_OPTIONS,
  LIFECYCLE_STATUS_LABELS,
  OLD_PART_DISPOSITION_OPTIONS,
} from '../../types/asset';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { AssetInwardTifModal } from './AssetInwardTifModal';
import { AssetDossierModal } from './AssetDossierModal';
import { CreateApprovalModal } from '../approvals/CreateApprovalModal';
import {
  ArrowRight,
  ArrowUpCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ShieldAlert,
  Tag,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';

interface AssetDetailModalProps {
  assetId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenTransfer: (asset: Asset) => void;
  onOpenLifecycle: (asset: Asset, preselectedTarget?: string) => void;
  onOpenEdit: (asset: Asset) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  assetId,
  isOpen,
  onClose,
  onOpenTransfer,
  onOpenLifecycle,
  onOpenEdit,
}) => {
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'overview' | 'components'>('overview');
  const [isInwardTifOpen, setIsInwardTifOpen] = useState(false);
  const [isDossierOpen, setIsDossierOpen] = useState(false);
  const [isApprovalOpen, setIsApprovalOpen] = useState(false);

  // Add Component Form State
  const [isAddCompOpen, setIsAddCompOpen] = useState(false);
  const [newCompType, setNewCompType] = useState(COMPONENT_TYPE_OPTIONS[0]);
  const [newCompName, setNewCompName] = useState('');
  const [newCompSlot, setNewCompSlot] = useState('Slot 1');
  const [newCompBrand, setNewCompBrand] = useState('');
  const [newCompSerial, setNewCompSerial] = useState('');
  const [newCompCost, setNewCompCost] = useState<number>(0);
  const [newCompReflectVal, setNewCompReflectVal] = useState(false);
  const [newCompCreateMaint, setNewCompCreateMaint] = useState(false);
  const [newCompNotes, setNewCompNotes] = useState('');
  const [isSubmittingComp, setIsSubmittingComp] = useState(false);

  // Upgrade / Replace Component Form State
  const [compToUpgrade, setCompToUpgrade] = useState<AssetComponent | null>(null);
  const [upgActionType, setUpgActionType] = useState('YUKSELTME_UPGRADE');
  const [upgNewName, setUpgNewName] = useState('');
  const [upgNewBrand, setUpgNewBrand] = useState('');
  const [upgNewSerial, setUpgNewSerial] = useState('');
  const [upgSlot, setUpgSlot] = useState('');
  const [upgDisposition, setUpgDisposition] = useState(OLD_PART_DISPOSITION_OPTIONS[0]);
  const [upgCostDelta, setUpgCostDelta] = useState<number>(0);
  const [upgReflectVal, setUpgReflectVal] = useState(true);
  const [upgCreateMaint, setUpgCreateMaint] = useState(true);
  const [upgReason, setUpgReason] = useState('');

  // Remove Component State
  const [compToRemove, setCompToRemove] = useState<AssetComponent | null>(null);
  const [remDisposition, setRemDisposition] = useState(OLD_PART_DISPOSITION_OPTIONS[0]);
  const [remReason, setRemReason] = useState('');

  const { data: detail, isLoading, error, refetch } = useQuery({
    queryKey: ['asset-detail', assetId],
    queryFn: () => assetService.getById(assetId!),
    enabled: isOpen && assetId !== null,
  });

  if (!isOpen) return null;

  const asset = detail?.asset;
  const movements = detail?.movements || [];
  const transitions = detail?.availableTransitions || [];
  const allComponents = detail?.components || [];
  const activeComponents = allComponents.filter((c) => c.status === 'AKTIF_TAKILI');
  const archivedComponents = allComponents.filter((c) => c.status !== 'AKTIF_TAKILI');
  const componentHistory = detail?.componentHistory || [];

  const refreshDetailAndList = () => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['asset-dossier', assetId] });
  };

  const handleAddComponentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset || !newCompName.trim()) {
      showToast('Lütfen bileşen adı / kapasite tanımını giriniz.', 'warning');
      return;
    }
    setIsSubmittingComp(true);
    try {
      await assetService.addComponent(asset.id, {
        componentType: newCompType,
        componentName: newCompName.trim(),
        slotOrPosition: newCompSlot.trim() || 'Dahili',
        brandModel: newCompBrand.trim() || undefined,
        serialNumber: newCompSerial.trim() || undefined,
        additionalCost: newCompCost > 0 ? newCompCost : 0,
        reflectToAssetValue: newCompReflectVal,
        createMaintenanceRecord: newCompCreateMaint,
        notes: newCompNotes.trim() || undefined,
      });
      showToast(`'${newCompName.trim()}' bileşeni cihaza başarıyla eklendi.`);
      setNewCompName('');
      setNewCompBrand('');
      setNewCompSerial('');
      setNewCompCost(0);
      setNewCompNotes('');
      setIsAddCompOpen(false);
      refreshDetailAndList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bileşen eklenirken hata oluştu.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmittingComp(false);
    }
  };

  const openUpgradeModalFor = (comp: AssetComponent) => {
    setCompToUpgrade(comp);
    setUpgActionType('YUKSELTME_UPGRADE');
    setUpgNewName('');
    setUpgNewBrand(comp.brandModel || '');
    setUpgNewSerial('');
    setUpgSlot(comp.slotOrPosition || 'Slot 1');
    setUpgDisposition(OLD_PART_DISPOSITION_OPTIONS[0]);
    setUpgCostDelta(0);
    setUpgReflectVal(true);
    setUpgCreateMaint(true);
    setUpgReason('');
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset || !compToUpgrade || !upgNewName.trim()) {
      showToast('Lütfen yeni bileşen / kapasite bilgisini giriniz (Örn: 16 GB DDR4 3200MHz).', 'warning');
      return;
    }
    setIsSubmittingComp(true);
    try {
      await assetService.upgradeComponent(asset.id, compToUpgrade.id, {
        actionType: upgActionType,
        newComponentName: upgNewName.trim(),
        newBrandModel: upgNewBrand.trim() || undefined,
        newSerialNumber: upgNewSerial.trim() || undefined,
        slotOrPosition: upgSlot.trim() || compToUpgrade.slotOrPosition,
        oldPartDisposition: upgDisposition,
        costDelta: upgCostDelta > 0 ? upgCostDelta : 0,
        reflectToAssetValue: upgReflectVal,
        createMaintenanceRecord: upgCreateMaint,
        reasonOrNotes: upgReason.trim() || undefined,
      });
      showToast(
        `${compToUpgrade.componentType} başarıyla '${compToUpgrade.componentName}' ➔ '${upgNewName.trim()}' olarak yükseltildi.`
      );
      setCompToUpgrade(null);
      refreshDetailAndList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Yükseltme işlemi sırasında hata oluştu.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmittingComp(false);
    }
  };

  const handleRemoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset || !compToRemove) return;
    setIsSubmittingComp(true);
    try {
      await assetService.removeComponent(asset.id, compToRemove.id, {
        disposition: remDisposition,
        reason: remReason.trim() || undefined,
      });
      showToast(`'${compToRemove.componentName}' bileşeni cihazdan söküldü (${remDisposition}).`);
      setCompToRemove(null);
      setRemReason('');
      refreshDetailAndList();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bileşen sökülürken hata oluştu.';
      showToast(msg, 'warning');
    } finally {
      setIsSubmittingComp(false);
    }
  };

  // Lifecycle Stepper calculation
  const getStepperStatus = () => {
    if (!asset) return { step1: true, step2: true, step3: false, step4: false, step5: false, step6: false };
    const status = (asset.status || '').toLowerCase();
    const isAssigned = Boolean(asset.assignee && !asset.assignee.toLowerCase().includes('atanmamış'));
    const isMaint = status.includes('bakım');
    const isDisposed = status.includes('hurda') || status.includes('kullanım dışı') || status.includes('pasif');

    return {
      step1: true, // Satın Alındı
      step2: true, // Taşınır Kaydı
      step3: Boolean(asset.roomId || asset.buildingId), // Odaya Yerleşti
      step4: isAssigned, // Zimmetlendi
      step5: isMaint || (!isDisposed && isAssigned), // Kullanım & Bakım
      step6: isDisposed, // Hurda / Düşüm
    };
  };

  const steps = getStepperStatus();

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={asset ? `${asset.code} — ${asset.name}` : 'Varlık Detayı'}
        maxWidth="4xl"
        variant="drawer"
      >
        {isLoading ? (
          <div className="flex items-center justify-center p-12 text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mr-3 text-blue-600" />
            <span>Varlık detayları yükleniyor...</span>
          </div>
        ) : error || !asset ? (
          <div className="p-6 text-center text-rose-600">
            Varlık detayları yüklenirken bir hata oluştu veya kayıt bulunamadı.
          </div>
        ) : (
          <div className="space-y-5">
            {/* Hero Banner: Identity, Badges and QR Code */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl gap-4 shadow-sm">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={asset.lifecycleStatus || asset.status} />
                  <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-white font-mono">
                    {asset.status}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-200 font-medium">
                    {asset.category}
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-100 font-semibold border border-indigo-400/30 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" />
                    {activeComponents.length} Takılı Bileşen &bull; {componentHistory.length} Revizyon
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white tracking-tight">{asset.name}</h2>
                <div className="text-sm text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    Kod: <strong className="text-white font-mono">{asset.code}</strong>
                  </span>
                  <span>
                    Barkod: <strong className="text-white font-mono">{asset.barcode || '-'}</strong>
                  </span>
                  <span>
                    Zimmetli: <strong className="text-emerald-300">{asset.assignee || 'Atanmamış'}</strong>
                  </span>
                  <span>
                    Rayiç Değer: <strong className="text-amber-300 font-mono">{formatCurrency(asset.estimatedValue)}</strong>
                  </span>
                </div>
              </div>

              {/* QR Code Container */}
              <div className="flex flex-col items-center bg-white p-2.5 rounded-lg shadow-md shrink-0">
                <QRCodeSvg value={asset.roomQrCode || asset.code} size={84} />
                <span className="text-[10px] font-mono text-slate-600 mt-1 font-semibold max-w-[90px] truncate text-center">
                  {asset.code}
                </span>
              </div>
            </div>

            {/* Navigation Tabs: Overview vs Hardware/Components & Upgrade History */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'overview'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 mr-1.5" />
                  Genel Bilgiler & Hareketler
                </button>
                <button
                  type="button"
                  data-tab="components"
                  onClick={() => setActiveTab('components')}
                  className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'components'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5 mr-1.5" />
                  Donanım / İçerik & Yükseltme Geçmişi ({activeComponents.length})
                </button>
              </div>

              {/* Quick Print / Dossier Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/assets/${asset.id}`);
                  }}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1 text-slate-600" /> Tam Sayfa Detay
                </button>
                <button
                  type="button"
                  onClick={() => setIsInwardTifOpen(true)}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5 mr-1 text-emerald-600" /> TİF Fişi
                </button>
                <button
                  type="button"
                  onClick={() => setIsDossierOpen(true)}
                  className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
                >
                  <FileCheck2 className="w-3.5 h-3.5 mr-1 text-blue-600" /> Tam Dosya (Sayıştay)
                </button>
              </div>
            </div>

            {activeTab === 'overview' ? (
              <div className="space-y-5">
                {/* 6-Stage Lifecycle Stepper */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                    Kurumsal Yaşam Döngüsü İlerlemesi
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {[
                      { num: 1, label: 'Satın Alındı', active: steps.step1 },
                      { num: 2, label: 'Taşınır Kaydı', active: steps.step2 },
                      { num: 3, label: 'Odaya Yerleşti', active: steps.step3 },
                      { num: 4, label: 'Zimmetlendi', active: steps.step4 },
                      { num: 5, label: 'Kullanım & Bakım', active: steps.step5 },
                      { num: 6, label: 'Hurda / Düşüm', active: steps.step6 },
                    ].map((s) => (
                      <div
                        key={s.num}
                        className={`flex flex-col items-center p-2 rounded-lg text-center transition-all ${
                          s.active
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-white text-slate-500 border border-slate-200'
                        }`}
                      >
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold mb-1 ${
                            s.active ? 'bg-white text-blue-600' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.active ? '✓' : s.num}
                        </div>
                        <div className="text-xs font-medium leading-tight">{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Action Toolbar */}
                {canWrite && (
                  <div className="flex flex-wrap items-center gap-2 p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl">
                    <span className="text-xs font-bold text-blue-900 mr-2 flex items-center">
                      <Wrench className="w-4 h-4 mr-1 text-blue-600" /> İşlemler:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTransfer(asset);
                      }}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition-colors"
                    >
                      <Send className="w-3.5 h-3.5 mr-1" /> Konum / Oda Transferi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLifecycle(asset);
                      }}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" /> Yaşam Döngüsü Geçişi
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('components')}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm transition-colors"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5 mr-1" /> Parça Yükselt / Değiştir (RAM, SSD vb.)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEdit(asset);
                      }}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-sm transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1 text-slate-500" /> Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsApprovalOpen(true)}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 shadow-sm transition-colors"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 mr-1 text-amber-600" /> Düşme / Onay Talebi
                    </button>
                  </div>
                )}

                {/* Active Components Summary Strip on Overview Tab */}
                <div className="p-4 bg-indigo-50/60 border border-indigo-200/80 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-indigo-600" />
                      Cihaz İçi Aktif Donanım / Bileşen Özeti ({activeComponents.length} Parça)
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('components')}
                      className="text-xs font-bold text-indigo-700 hover:text-indigo-900 underline flex items-center gap-1"
                    >
                      Detaylı İncele & Yükseltme Yap <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {activeComponents.length === 0 ? (
                    <div className="text-xs text-slate-500">
                      Bu varlık için henüz alt bileşen (RAM, SSD, Ekran Kartı, Akü vb.) tanımlanmamış.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('components');
                          setIsAddCompOpen(true);
                        }}
                        className="text-indigo-700 font-semibold underline"
                      >
                        Hemen bileşen ekleyin
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {activeComponents.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 bg-white rounded-lg border border-indigo-100 shadow-2xs flex flex-col justify-between"
                        >
                          <div>
                            <div className="text-[10px] font-bold text-indigo-600 uppercase tracking-wide">
                              {c.componentType} {c.slotOrPosition ? `• ${c.slotOrPosition}` : ''}
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-0.5">{c.componentName}</div>
                          </div>
                          {(c.brandModel || c.serialNumber) && (
                            <div className="text-[10px] text-slate-500 mt-1 font-mono truncate">
                              {c.brandModel || ''} {c.serialNumber ? `• SN: ${c.serialNumber}` : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Available State Transitions (If any) */}
                {transitions.length > 0 && canWrite && (
                  <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl space-y-2">
                    <div className="text-xs font-bold text-amber-900 flex items-center">
                      <RefreshCw className="w-3.5 h-3.5 mr-1 text-amber-700" />
                      ⚡ Hızlı Yaşam Döngüsü Durum Geçişleri:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {transitions.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenLifecycle(asset, t);
                          }}
                          className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-md bg-white text-amber-900 border border-amber-300 hover:bg-amber-100 shadow-xs transition-colors"
                        >
                          ➔ {LIFECYCLE_STATUS_LABELS[t] || t}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <Building2 className="w-3.5 h-3.5 mr-1 text-slate-400" /> Hizmet Binası & Kat
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.buildingName || 'Belirtilmedi'}
                      {asset.floorName ? ` - ${asset.floorName}` : ''}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400" /> Oda / Lokasyon
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.roomNumber ? `Oda ${asset.roomNumber} (${asset.roomName || ''})` : asset.location || 'Genel Depo'}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <Tag className="w-3.5 h-3.5 mr-1 text-slate-400" /> Sorumlu Müdürlük
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.departmentName || asset.unit || '-'}
                      {asset.subUnitName ? ` (${asset.subUnitName})` : ''}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <User className="w-3.5 h-3.5 mr-1 text-slate-400" /> Zimmetli Personel
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.assignee || 'Atanmamış'}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-slate-400" /> Kondisyon / Durum
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.condition || 'Çok İyi'}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <DollarSign className="w-3.5 h-3.5 mr-1 text-slate-400" /> Tahmini Rayiç Değer
                    </div>
                    <div className="font-semibold text-slate-800">
                      {formatCurrency(asset.estimatedValue)}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <Calendar className="w-3.5 h-3.5 mr-1 text-slate-400" /> Edinme / Alım Tarihi
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.acquisitionDate || '-'}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" /> Garanti Bitiş Tarihi
                    </div>
                    <div className="font-semibold text-slate-800">
                      {asset.warrantyEndDate || '-'}
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <div className="text-xs font-medium text-slate-500 flex items-center">
                      <FileText className="w-3.5 h-3.5 mr-1 text-slate-400" /> Marka / Model / Seri No
                    </div>
                    <div className="font-semibold text-slate-800 truncate" title={`${asset.brandModel || '-'} / SN: ${asset.serialNumber || '-'}`}>
                      {asset.brandModel || '-'} &bull; SN: {asset.serialNumber || '-'}
                    </div>
                  </div>
                </div>

                {/* Notes Section */}
                {asset.notes && (
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-sm">
                    <div className="text-xs font-medium text-slate-500 mb-1">Açıklama & Notlar:</div>
                    <div className="text-slate-700 whitespace-pre-wrap">{asset.notes}</div>
                  </div>
                )}

                {/* Movements History */}
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center justify-between">
                    <span>Konum ve Hareket Geçmişi</span>
                    <span className="text-xs font-normal text-slate-500">
                      Toplam {movements.length} kayıt
                    </span>
                  </h4>

                  {movements.length === 0 ? (
                    <div className="p-4 bg-slate-50 rounded-lg text-center text-sm text-slate-500">
                      Henüz hareket kaydı bulunmuyor.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-56">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-semibold sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left">Tarih</th>
                            <th className="px-3 py-2 text-left">İşlem</th>
                            <th className="px-3 py-2 text-left">Çıkış Konumu</th>
                            <th className="px-3 py-2 text-left">Varış Konumu</th>
                            <th className="px-3 py-2 text-left">Açıklama / Detay</th>
                            <th className="px-3 py-2 text-left">İşlemi Yapan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {movements.map((m, idx) => (
                            <tr key={m.id || idx} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                                {formatDateTime(m.timestamp)}
                              </td>
                              <td className="px-3 py-2">
                                <span className="font-semibold text-blue-700">{m.typeLabel}</span>
                              </td>
                              <td className="px-3 py-2 text-slate-600 max-w-[130px] truncate">
                                {m.fromLocation || '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-800 font-medium max-w-[130px] truncate">
                                {m.toLocation || '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-600 max-w-[220px] truncate" title={m.note}>
                                {m.note || '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                {m.performedBy}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* TAB 2: HARDWARE / SUB-COMPONENTS & UPGRADE HISTORY */
              <div className="space-y-6">
                {/* Active Components Header & Add Button */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-indigo-50/70 p-4 rounded-xl border border-indigo-200">
                  <div>
                    <h3 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-indigo-600" />
                      Cihaz İçi Takılı Bileşenler ve Donanım Özellikleri ({activeComponents.length} Aktif Parça)
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Cihaz çalışana zimmetliyken veya depodayken RAM, SSD, Ekran Kartı, Akü, Modül vb. parçaları yükseltebilir (Örn: 8 GB ➔ 16 GB), değiştirebilir veya yeni parça ekleyebilirsiniz.
                    </p>
                  </div>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddCompOpen((prev) => !prev);
                        setCompToUpgrade(null);
                        setCompToRemove(null);
                      }}
                      className="inline-flex items-center px-3.5 py-2 text-xs font-bold rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4 mr-1.5" />
                      Yeni Bileşen / Parça Ekle
                    </button>
                  )}
                </div>

                {/* Inline Form: Add New Component */}
                {isAddCompOpen && canWrite && (
                  <form
                    onSubmit={handleAddComponentSubmit}
                    className="p-4 bg-white rounded-xl border-2 border-indigo-500 shadow-md space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wide flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-indigo-600" />
                        Cihaza Yeni Alt Bileşen / Donanım Ekle
                      </h4>
                      <button
                        type="button"
                        onClick={() => setIsAddCompOpen(false)}
                        className="text-xs text-slate-400 hover:text-slate-600"
                      >
                        Kapat ✕
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Bileşen Türü *
                        </label>
                        <select
                          value={newCompType}
                          onChange={(e) => setNewCompType(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        >
                          {COMPONENT_TYPE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Parça Adı / Kapasite / Teknik Özellik *
                        </label>
                        <input
                          type="text"
                          required
                          value={newCompName}
                          onChange={(e) => setNewCompName(e.target.value)}
                          placeholder="Örn: 16 GB DDR4 3200MHz RAM veya 1 TB NVMe M.2 SSD"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Takıldığı Yuva / Slot
                        </label>
                        <input
                          type="text"
                          value={newCompSlot}
                          onChange={(e) => setNewCompSlot(e.target.value)}
                          placeholder="Örn: DIMM Slot 2"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Marka / Model
                        </label>
                        <input
                          type="text"
                          value={newCompBrand}
                          onChange={(e) => setNewCompBrand(e.target.value)}
                          placeholder="Örn: Kingston Fury"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Parça Seri No
                        </label>
                        <input
                          type="text"
                          value={newCompSerial}
                          onChange={(e) => setNewCompSerial(e.target.value)}
                          placeholder="Örn: SN-KNG-9921"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ek Maliyet (TL)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={newCompCost}
                          onChange={(e) => setNewCompCost(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newCompReflectVal}
                          onChange={(e) => setNewCompReflectVal(e.target.checked)}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Ek maliyeti cihazın tahmini rayiç değerine (+TL) ekle</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newCompCreateMaint}
                          onChange={(e) => setNewCompCreateMaint(e.target.checked)}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Tamamlanmış Teknik Servis / Bakım kaydı olarak da işle</span>
                      </label>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={newCompNotes}
                        onChange={(e) => setNewCompNotes(e.target.value)}
                        placeholder="Açıklama / Gerekçe (Örn: İkinci RAM slotuna ek bellek takıldı)..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsAddCompOpen(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingComp}
                        className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg shadow-xs disabled:opacity-50"
                      >
                        {isSubmittingComp ? 'Ekleniyor...' : 'Bileşeni Kaydet'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Form: Upgrade / Replace Existing Component (e.g., 8GB RAM -> 16GB RAM) */}
                {compToUpgrade && canWrite && (
                  <form
                    onSubmit={handleUpgradeSubmit}
                    className="p-4 bg-amber-50/70 rounded-xl border-2 border-amber-500 shadow-md space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                      <div>
                        <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
                          <ArrowUpCircle className="w-4 h-4 text-amber-600" />
                          Bileşen Yükseltme / Parça Değişimi: [{compToUpgrade.componentType}]
                        </h4>
                        <div className="text-xs text-slate-700 mt-0.5">
                          Mevcut Takılı Parça:{' '}
                          <strong className="line-through text-rose-700">{compToUpgrade.componentName}</strong>{' '}
                          {compToUpgrade.serialNumber ? `(SN: ${compToUpgrade.serialNumber})` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCompToUpgrade(null)}
                        className="text-xs text-slate-500 hover:text-slate-700"
                      >
                        Kapat ✕
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          İşlem Türü
                        </label>
                        <select
                          value={upgActionType}
                          onChange={(e) => setUpgActionType(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        >
                          <option value="YUKSELTME_UPGRADE">Kapasite / Performans Yükseltme (Upgrade)</option>
                          <option value="PARCA_DEGISIMI">Birebir Parça Değişimi / Yenileme</option>
                          <option value="ONARIM_REVIZYON">Arıza Kaynaklı Parça Revizyonu</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Yeni Takılan Parça / Kapasite Tanımı *
                        </label>
                        <input
                          type="text"
                          required
                          value={upgNewName}
                          onChange={(e) => setUpgNewName(e.target.value)}
                          placeholder={`Örn: 16 GB DDR4 3200MHz RAM (Eskisi: ${compToUpgrade.componentName})`}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-amber-400 bg-white font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Yeni Marka / Model
                        </label>
                        <input
                          type="text"
                          value={upgNewBrand}
                          onChange={(e) => setUpgNewBrand(e.target.value)}
                          placeholder="Örn: Kingston Fury"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Yeni Parça Seri No
                        </label>
                        <input
                          type="text"
                          value={upgNewSerial}
                          onChange={(e) => setUpgNewSerial(e.target.value)}
                          placeholder="Örn: SN-NEW-16G"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Sökülen Eski Parçanın Akıbeti
                        </label>
                        <select
                          value={upgDisposition}
                          onChange={(e) => setUpgDisposition(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        >
                          {OLD_PART_DISPOSITION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Yükseltme Maliyeti (TL)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={upgCostDelta}
                          onChange={(e) => setUpgCostDelta(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={upgReflectVal}
                          onChange={(e) => setUpgReflectVal(e.target.checked)}
                          className="rounded border-slate-300 text-amber-600"
                        />
                        <span>Yükseltme maliyetini varlığın rayiç değerine (+TL) yansıt</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={upgCreateMaint}
                          onChange={(e) => setUpgCreateMaint(e.target.checked)}
                          className="rounded border-slate-300 text-amber-600"
                        />
                        <span>Bakım & Onarım geçmişine tamamlanmış yükseltme iş emri ekle</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Yükseltme / Değişim Gerekçesi ve Teknik Not
                      </label>
                      <input
                        type="text"
                        value={upgReason}
                        onChange={(e) => setUpgReason(e.target.value)}
                        placeholder="Örn: Çalışanın kullandığı mühendislik/CBS yazılımları için 8 GB RAM yetersiz kaldığından 16 GB RAM ile yükseltildi."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setCompToUpgrade(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingComp}
                        className="px-4 py-1.5 text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 rounded-lg shadow-xs disabled:opacity-50"
                      >
                        {isSubmittingComp ? 'Yükseltiliyor...' : 'Yükseltmeyi / Değişimi Onayla'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Form: Remove Component */}
                {compToRemove && canWrite && (
                  <form
                    onSubmit={handleRemoveSubmit}
                    className="p-4 bg-rose-50/70 rounded-xl border-2 border-rose-400 shadow-md space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-rose-200 pb-2">
                      <h4 className="text-xs font-bold text-rose-950 uppercase">
                        Bileşeni Cihazdan Sök / Ayır: {compToRemove.componentType} — {compToRemove.componentName}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setCompToRemove(null)}
                        className="text-xs text-slate-500 hover:text-slate-700"
                      >
                        Kapat ✕
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Sökülen Parçanın Akıbeti
                        </label>
                        <select
                          value={remDisposition}
                          onChange={(e) => setRemDisposition(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        >
                          {OLD_PART_DISPOSITION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Söküm Gerekçesi
                        </label>
                        <input
                          type="text"
                          value={remReason}
                          onChange={(e) => setRemReason(e.target.value)}
                          placeholder="Örn: Parça arızalandı / Yedek depoya çekildi..."
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCompToRemove(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        İptal
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingComp}
                        className="px-4 py-1.5 text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 rounded-lg"
                      >
                        {isSubmittingComp ? 'Sökülüyor...' : 'Parçayı Sök'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Active Installed Components Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-700 font-semibold">
                      <tr>
                        <th className="px-3 py-2.5 text-left">Bileşen Türü & Yuva</th>
                        <th className="px-3 py-2.5 text-left">Takılı Parça / Kapasite Tanımı</th>
                        <th className="px-3 py-2.5 text-left">Marka & Seri No</th>
                        <th className="px-3 py-2.5 text-left">Takılma Tarihi & Yetkili</th>
                        <th className="px-3 py-2.5 text-right">İşlemler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {activeComponents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-slate-500">
                            Cihaz üzerinde kayıtlı aktif alt bileşen bulunmuyor. Sağ üstteki{' '}
                            <strong>Yeni Bileşen / Parça Ekle</strong> butonuyla RAM, Disk, Ekran Kartı, Akü vb. ekleyebilirsiniz.
                          </td>
                        </tr>
                      ) : (
                        activeComponents.map((comp) => (
                          <tr key={comp.id} className="hover:bg-slate-50/80">
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="font-bold text-indigo-900">{comp.componentType}</div>
                              <div className="text-[11px] text-slate-500">{comp.slotOrPosition || 'Dahili'}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-bold text-slate-900 text-xs">{comp.componentName}</div>
                              {comp.notes && (
                                <div className="text-[11px] text-slate-500 max-w-xs truncate" title={comp.notes}>
                                  {comp.notes}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="text-slate-800 font-medium">{comp.brandModel || '-'}</div>
                              {comp.serialNumber && (
                                <div className="text-[11px] font-mono text-slate-500">SN: {comp.serialNumber}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="text-slate-700">{comp.installedAt || '-'}</div>
                              <div className="text-[11px] text-slate-500">{comp.installedBy}</div>
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {canWrite && (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openUpgradeModalFor(comp)}
                                    className="inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors"
                                    title="Bu parçayı üst modelle yükselt veya değiştir (Örn: 8GB -> 16GB RAM)"
                                  >
                                    <ArrowUpCircle className="w-3.5 h-3.5 mr-1 text-amber-700" />
                                    Yükselt / Değiştir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCompToRemove(comp)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                    title="Parçayı Cihazdan Sök"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Upgrade & Component Revision History Table */}
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <History className="w-4 h-4 text-indigo-600" />
                      Bileşen Yükseltme ve Değişim Tarihçesi (Eski Parça ➔ Yeni Parça Kronolojisi)
                    </h4>
                    <span className="text-xs text-slate-500">
                      Toplam {componentHistory.length} revizyon kaydı
                    </span>
                  </div>

                  {componentHistory.length === 0 ? (
                    <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500">
                      Bu cihaz için henüz parça değişim veya yükseltme geçmişi bulunmuyor.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-slate-700 font-semibold">
                          <tr>
                            <th className="px-3 py-2 text-left">Tarih & Yetkili</th>
                            <th className="px-3 py-2 text-left">İşlem & Bileşen</th>
                            <th className="px-3 py-2 text-left">Eski Durum ➔ Yeni Durum</th>
                            <th className="px-3 py-2 text-left">Eski Parça Akıbeti & Zimmetli</th>
                            <th className="px-3 py-2 text-right">Maliyet Etkisi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {componentHistory.map((h) => (
                            <tr key={h.id} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div className="font-medium text-slate-800">{h.performedAt}</div>
                                <div className="text-[11px] text-slate-500">{h.performedBy}</div>
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-0.5 ${
                                    h.actionType === 'YUKSELTME_UPGRADE'
                                      ? 'bg-amber-100 text-amber-900'
                                      : h.actionType === 'PARCA_EKLEME'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : h.actionType === 'PARCA_SOKME'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-blue-100 text-blue-800'
                                  }`}
                                >
                                  {h.actionType === 'YUKSELTME_UPGRADE'
                                    ? 'YÜKSELTME (UPGRADE)'
                                    : h.actionType === 'PARCA_DEGISIMI'
                                    ? 'PARÇA DEĞİŞİMİ'
                                    : h.actionType === 'PARCA_EKLEME'
                                    ? 'YENİ PARÇA EKLEME'
                                    : h.actionType === 'PARCA_SOKME'
                                    ? 'PARÇA SÖKÜMÜ'
                                    : 'İLK KAYIT'}
                                </span>
                                <div className="font-bold text-slate-800">
                                  {h.componentType} {h.slotOrPosition ? `(${h.slotOrPosition})` : ''}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex flex-col gap-0.5">
                                  {h.oldValue && h.oldValue !== '-' && (
                                    <span className="text-[11px] text-rose-700 line-through">
                                      Eski: {h.oldValue}
                                    </span>
                                  )}
                                  <span className="font-bold text-emerald-800">
                                    Yeni: {h.newValue}
                                  </span>
                                  {h.reasonOrNotes && (
                                    <span className="text-[11px] text-slate-500 italic mt-0.5">
                                      "{h.reasonOrNotes}"
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="text-slate-700 font-medium">
                                  {h.oldPartDisposition && h.oldPartDisposition !== '-'
                                    ? h.oldPartDisposition
                                    : '-'}
                                </div>
                                {h.assigneeAtTime && (
                                  <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                                    Zimmetli: {h.assigneeAtTime}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap font-mono">
                                {h.costDelta && h.costDelta > 0 ? (
                                  <div>
                                    <div className="font-bold text-slate-900">
                                      +{formatCurrency(h.costDelta)}
                                    </div>
                                    {h.reflectedToAssetValue && (
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-sans font-semibold">
                                        Rayiç Değere Eklendi
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Removed / Old Components Archive */}
                {archivedComponents.length > 0 && (
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      Cihazdan Sökülen / Yükseltme Sonrası Ayrılan Eski Parçalar ({archivedComponents.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {archivedComponents.map((old) => (
                        <div
                          key={old.id}
                          className="p-2.5 bg-white rounded-lg border border-slate-200 text-xs flex items-center justify-between"
                        >
                          <div>
                            <span className="font-semibold text-slate-500 line-through">
                              {old.componentType}: {old.componentName}
                            </span>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {old.serialNumber ? `SN: ${old.serialNumber} • ` : ''}
                              Sökülme: {old.removedAt || '-'}
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {old.status === 'YUKSELTILDI_ESKI'
                              ? 'Yükseltildi (Depoda)'
                              : old.status === 'ARIZALI_HURDA'
                              ? 'Hurda / Arızalı'
                              : 'Söküldü'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Printable Modals */}
      <AssetInwardTifModal
        isOpen={isInwardTifOpen}
        onClose={() => setIsInwardTifOpen(false)}
        asset={asset || null}
      />
      <AssetDossierModal
        isOpen={isDossierOpen}
        onClose={() => setIsDossierOpen(false)}
        assetId={asset?.id || null}
      />
      <CreateApprovalModal
        isOpen={isApprovalOpen}
        onClose={() => setIsApprovalOpen(false)}
        targetAsset={asset ? { id: asset.id, code: asset.code, name: asset.name } : null}
      />
    </>
  );
};
