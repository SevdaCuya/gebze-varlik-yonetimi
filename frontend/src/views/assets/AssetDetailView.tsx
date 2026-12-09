import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ExternalLink,
  FileText,
  History,
  Layers,
  MapPin,
  Pencil,
  Printer,
  RefreshCw,
  ShieldCheck,
  Tag,
  User,
  Wrench,
} from 'lucide-react';
import { assetService } from '../../services/assetService';
import { documentService } from '../../services/documentService';
import { enterpriseService } from '../../services/enterpriseService';
import { useAuth } from '../../hooks/useAuth';
import { StatusBadge } from '../../components/common/Badge';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { AuditDiffViewer } from '../../components/common/AuditDiffViewer';
import { Button } from '../../components/common/Button';
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '../../components/common/formatters';
import { AssetFormModal } from './AssetFormModal';
import { PATHS } from '../../router/paths';

type DetailTab = 'general' | 'assignments' | 'movements' | 'maintenances' | 'documents' | 'audit';

export const AssetDetailView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canWrite } = useAuth();

  const numericId = Number(id);
  const isValidId = Number.isInteger(numericId) && numericId > 0;

  const [activeTab, setActiveTab] = useState<DetailTab>('general');
  const [isEditOpen, setIsEditOpen] = useState(false);

  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['asset-detail-page', numericId],
    queryFn: () => assetService.getById(numericId),
    enabled: isValidId,
  });

  const { data: dossier, isLoading: isLoadingDossier } = useQuery({
    queryKey: ['asset-dossier-page', numericId],
    queryFn: () => assetService.getAssetDossier(numericId),
    enabled: isValidId,
  });

  const { data: documentsData, isLoading: isLoadingDocs } = useQuery({
    queryKey: ['asset-documents-page', numericId],
    queryFn: () => documentService.getAll({ assetId: numericId, size: 50 }),
    enabled: isValidId && activeTab === 'documents',
  });

  const { data: auditData, isLoading: isLoadingAudit } = useQuery({
    queryKey: ['asset-audit-logs-page', numericId],
    queryFn: () => enterpriseService.getAuditLogs({ size: 50 }),
    enabled: isValidId && activeTab === 'audit',
  });

  const asset = detail?.asset;
  const activeComponents = detail?.components || dossier?.components || [];
  const assignments = dossier?.assignments || [];
  const maintenances = dossier?.maintenances || [];
  const movements = detail?.movements || dossier?.movements || [];
  const documents = documentsData?.items || [];

  const matchedAuditLogs = useMemo(() => {
    const items = auditData?.items || [];
    if (!asset) return [];
    const assetIdStr = String(asset.id);
    const assetCode = asset.code.toLowerCase();
    return items.filter(
      (log) =>
        log.entityId === assetIdStr ||
        log.entityId?.toLowerCase() === assetCode ||
        log.description.toLowerCase().includes(assetCode)
    );
  }, [auditData, asset]);

  if (!isValidId) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
          Geçersiz varlık kimliği belirtildi.
        </p>
        <Button variant="secondary" onClick={() => navigate(PATHS.ASSETS)}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Envanter Listesine Dön
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        <div className="h-12 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        <div className="h-64 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
      </div>
    );
  }

  if (isError || !asset) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-rose-200 dark:border-rose-900 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          Varlık detayları yüklenemedi: {error instanceof Error ? error.message : 'Kayıt bulunamadı.'}
        </p>
        <div className="flex items-center justify-center gap-2">
          <Button variant="secondary" onClick={() => navigate(PATHS.ASSETS)}>
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Envantere Dön
          </Button>
          <Button variant="primary" onClick={() => void refetch()}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Tekrar Dene
          </Button>
        </div>
      </div>
    );
  }

  const locationSummary = [
    asset.departmentName || asset.unit,
    asset.buildingName,
    asset.floorName,
    asset.roomNumber ? `Oda ${asset.roomNumber}` : asset.roomName || asset.location,
  ]
    .filter(Boolean)
    .join(' / ');

  const tabs: Array<{ id: DetailTab; label: string; count?: number; icon: React.ReactNode }> = [
    { id: 'general', label: 'Genel', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'assignments', label: 'Zimmet', count: assignments.length, icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'movements', label: 'Hareketler', count: movements.length, icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
    { id: 'maintenances', label: 'Bakım', count: maintenances.length, icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'documents', label: 'Belgeler', count: documentsData?.total, icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'audit', label: 'Denetim Geçmişi', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={() => navigate(PATHS.ASSETS)}>
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Varlık Envanterine Dön
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
            title="Varlık özet kartını yazdır"
          >
            <Printer className="w-4 h-4 mr-1.5" />
            QR / Kart Yazdır
          </Button>
          {canWrite && (
            <Button variant="primary" size="sm" onClick={() => setIsEditOpen(true)}>
              <Pencil className="w-4 h-4 mr-1.5" />
              Varlığı Düzenle
            </Button>
          )}
        </div>
      </div>

      {/* Hero Summary Card */}
      <div className="rounded-xl bg-gradient-to-br from-slate-900 via-slate-900 to-brand-950 text-white p-5 sm:p-6 shadow-md border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={asset.lifecycleStatus || asset.status} />
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/10 text-slate-100 font-mono">
                {asset.code}
              </span>
              {asset.category && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-brand-500/25 text-brand-100 border border-brand-400/30 font-medium flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  {asset.category}
                </span>
              )}
              {asset.tifCode && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-200 font-mono">
                  TİF: {asset.tifCode}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {asset.name}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
              <div className="flex items-start gap-2 text-xs text-slate-300">
                <User className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-400">Zimmetli Personel</div>
                  <div className="font-semibold text-white">
                    {asset.assignee || dossier?.assignedPersonnelName || 'Atanmamış (Ambar)'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-300">
                <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-400">Konum & Müdürlük</div>
                  <div className="font-semibold text-white">
                    {locationSummary || 'Konum Tanımsız'}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-300">
                <Building2 className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-400">Marka / Model & Seri</div>
                  <div className="font-semibold text-white font-mono">
                    {asset.brandModel || '—'} {asset.serialNumber ? `(${asset.serialNumber})` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] text-slate-400">Rayiç / Edinme Değeri</div>
                  <div className="font-bold text-amber-300 tabular-nums">
                    {formatCurrency(asset.estimatedValue)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center bg-white p-3 rounded-xl shadow-sm shrink-0 self-start lg:self-center">
            <QRCodeSvg value={asset.roomQrCode || asset.code} size={96} />
            <span className="text-[10px] font-mono text-slate-700 font-bold mt-1.5">
              {asset.code}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div
        role="tablist"
        aria-label="Varlık detay sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-brand-700 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {formatNumber(tab.count)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Künye & Teknik Bilgiler
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Barkod Numarası</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {asset.barcode || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Seri Numarası</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {asset.serialNumber || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Kondisyon</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {asset.condition || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Tedarikçi</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {asset.supplier || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Edinme Tarihi</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {formatDate(asset.acquisitionDate)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Garanti Bitiş Tarihi</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                  {formatDate(asset.warrantyEndDate)}
                </dd>
              </div>
            </dl>
            {asset.notes && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  İdari & Teknik Notlar
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {asset.notes}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-indigo-500" />
                Donanım & Alt Bileşenler ({activeComponents.length})
              </h3>
              {activeComponents.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kayıtlı alt donanım bileşeni bulunmuyor.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeComponents.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs"
                    >
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.componentName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.componentType} {c.slotOrPosition ? `• ${c.slotOrPosition}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Amortisman & Veri Kalitesi
            </h2>
            {isLoadingDossier ? (
              <div className="h-28 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : (
              <>
                {dossier?.depreciation ? (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Faydalı Ömür</span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {dossier.depreciation.usefulLifeYears} Yıl (%{dossier.depreciation.annualRatePercent})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Birikmiş Amortisman</span>
                      <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                        {formatCurrency(dossier.depreciation.accumulatedDepreciation)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Net Defter Değeri</span>
                      <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(dossier.depreciation.netBookValue)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Amortisman hesabı bulunmuyor.
                  </p>
                )}

                {dossier?.dataQualityChecklist && (
                  <div className="space-y-1.5 text-xs pt-2">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Veri Tamlık Kontrolü
                    </div>
                    {[
                      { label: 'Seri Numarası', ok: dossier.dataQualityChecklist.hasSerialNumber },
                      { label: 'Barkod Etiketi', ok: dossier.dataQualityChecklist.hasBarcode },
                      { label: 'Marka & Model', ok: dossier.dataQualityChecklist.hasBrandModel },
                      { label: 'Fiziksel Konum', ok: dossier.dataQualityChecklist.hasLocation },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                        <span
                          className={`font-semibold ${
                            item.ok
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {item.ok ? 'Tamam' : 'Eksik'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'assignments' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Zimmet Geçmişi ({assignments.length})
          </h2>
          {assignments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Bu varlık için henüz zimmet kaydı bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {assignments.map((a) => (
                <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {a.personnelName}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {a.departmentName || 'Müdürlük belirtilmemiş'} &bull;{' '}
                      {formatDate(a.assignedAt || a.startDate)}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'movements' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-1.5">
            <History className="w-4 h-4 text-sky-500" />
            Transfer & Hareket Kayıtları ({movements.length})
          </h2>
          {movements.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Konum veya birim hareketi kaydedilmemiş.
            </p>
          ) : (
            <div className="space-y-2.5">
              {movements.map((m) => {
                const moveType = 'typeLabel' in m ? m.typeLabel || m.type : m.movementType;
                const moveNote = 'note' in m ? m.note : 'notes' in m ? m.notes : undefined;
                const moveDate = 'timestamp' in m ? m.timestamp : m.movedAt;
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {moveType}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {m.fromLocation || 'Başlangıç'} &rarr; {m.toLocation || 'Hedef'}
                      </div>
                      {moveNote && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{moveNote}</div>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDateTime(moveDate)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'maintenances' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Bakım & Onarım Kayıtları ({maintenances.length})
          </h2>
          {maintenances.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Bu varlık için bakım veya arıza kaydı bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {maintenances.map((m) => (
                <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {m.maintenanceType}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {m.issueDescription || m.description || 'Açıklama yok'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(m.cost)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {m.status || formatDate(m.completedAt || m.startDate)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Bağlı Belgeler & Tutanaklar
          </h2>
          {isLoadingDocs ? (
            <div className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : documents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Bu varlığa bağlı belge arşivi kaydı bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {documents.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{doc.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {doc.docCode} &bull; {doc.documentType} &bull; {doc.fileName}
                    </div>
                  </div>
                  <a
                    href={documentService.getFileUrl(doc.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Aç
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Denetim Günlüğü & Değişiklik Farkları
          </h2>
          {isLoadingAudit ? (
            <div className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : matchedAuditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Son denetim kayıtlarında bu varlıkla eşleşen işlem bulunamadı.
            </p>
          ) : (
            <div className="space-y-3">
              {matchedAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {log.actionType} &mdash; {log.actorName} ({log.actorUsername})
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 mt-1">{log.description}</p>
                  <AuditDiffViewer oldValueJson={log.oldValueJson} newValueJson={log.newValueJson} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <AssetFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        assetToEdit={asset}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['asset-detail-page', numericId] });
          void queryClient.invalidateQueries({ queryKey: ['asset-dossier-page', numericId] });
          void queryClient.invalidateQueries({ queryKey: ['assets'] });
        }}
      />
    </div>
  );
};
