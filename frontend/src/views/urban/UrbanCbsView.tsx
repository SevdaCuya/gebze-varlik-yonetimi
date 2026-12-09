import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  Lightbulb,
  Trees,
  Armchair,
  Route,
  Droplets,
  Headphones,
  Plus,
  Wrench,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { urbanCbsService, UrbanAsset } from '../../services/urbanCbsService';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

const CATEGORY_META: Record<string, { label: string; color: string; dot: string; icon: React.ReactNode }> = {
  AYDINLATMA: {
    label: 'Aydınlatma Direkleri',
    color: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: '#f59e0b',
    icon: <Lightbulb className="w-3.5 h-3.5" />,
  },
  PARK_BAHCE: {
    label: 'Park, Bahçe & Oyun Grubu',
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: '#10b981',
    icon: <Trees className="w-3.5 h-3.5" />,
  },
  KENT_MOBILYASI: {
    label: 'Akıllı Kent Mobilyası',
    color: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: '#0d9488',
    icon: <Armchair className="w-3.5 h-3.5" />,
  },
  YOL_ALTYAPI: {
    label: 'Yol, Kavşak & Üst Geçit',
    color: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: '#2563eb',
    icon: <Route className="w-3.5 h-3.5" />,
  },
  SU_KANALIZASYON: {
    label: 'Yağmur Suyu & Altyapı',
    color: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: '#6366f1',
    icon: <Droplets className="w-3.5 h-3.5" />,
  },
};

export const UrbanCbsView: React.FC = () => {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'map' | 'alo153'>('map');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [selectedAsset, setSelectedAsset] = useState<UrbanAsset | null>(null);

  // Add CBS Asset Modal
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('PARK_BAHCE');
  const [newNeigh, setNewNeigh] = useState('Hacıhalil Mah.');
  const [newStreet, setNewStreet] = useState('');
  const [newLat, setNewLat] = useState('40.799500');
  const [newLng, setNewLng] = useState('29.431800');
  const [newSpecs, setNewSpecs] = useState('');

  // Add Alo 153 / CİMER Ticket Modal
  const [isAddTicketOpen, setIsAddTicketOpen] = useState(false);
  const [tChannel, setTChannel] = useState('ALO_153');
  const [tCitizen, setTCitizen] = useState('');
  const [tNeigh, setTNeigh] = useState('Tatlıkuyu Mah.');
  const [tInfraId, setTInfraId] = useState('');
  const [tIssue, setTIssue] = useState('');
  const [tPriority, setTPriority] = useState('NORMAL');

  const { data: urbanAssets = [] } = useQuery({
    queryKey: ['urban-cbs-assets'],
    queryFn: urbanCbsService.getUrbanAssets,
  });

  const { data: citizenTickets = [] } = useQuery({
    queryKey: ['urban-citizen-requests'],
    queryFn: urbanCbsService.getCitizenRequests,
  });

  const filteredAssets = useMemo(
    () => (catFilter === 'ALL' ? urbanAssets : urbanAssets.filter((a) => a.infraCategory === catFilter)),
    [urbanAssets, catFilter]
  );

  // Normalize Gebze coordinates (Lat: 40.765..40.825, Lng: 29.385..29.455) onto SVG canvas (800x360)
  const projectPoint = (lat: number, lng: number) => {
    const minLat = 40.765;
    const maxLat = 40.826;
    const minLng = 29.388;
    const maxLng = 29.452;
    const x = Math.max(40, Math.min(760, ((lng - minLng) / (maxLng - minLng)) * 720 + 40));
    const y = Math.max(35, Math.min(325, (1 - (lat - minLat) / (maxLat - minLat)) * 290 + 35));
    return { x, y };
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await urbanCbsService.createUrbanAsset({
        name: newName,
        infraCategory: newCat,
        neighborhood: newNeigh,
        streetOrPark: newStreet,
        latitude: Number(newLat),
        longitude: Number(newLng),
        specsSummary: newSpecs,
      });
      showToast(`${res.assetCode} kodlu CBS kent varlığı haritaya eklendi.`);
      setIsAddAssetOpen(false);
      setNewName('');
      setNewStreet('');
      setNewSpecs('');
      queryClient.invalidateQueries({ queryKey: ['urban-cbs-assets'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Hata oluştu.', 'warning');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await urbanCbsService.createCitizenRequest({
        sourceChannel: tChannel,
        citizenName: tCitizen || 'Vatandaş',
        neighborhood: tNeigh,
        infraAssetId: tInfraId ? Number(tInfraId) : undefined,
        issueSummary: tIssue,
        priority: tPriority,
      });
      showToast(`${res.ticketNo} nolu vatandaş arıza kaydı açıldı.`);
      setIsAddTicketOpen(false);
      setTIssue('');
      setTCitizen('');
      queryClient.invalidateQueries({ queryKey: ['urban-citizen-requests'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Kayıt oluşturulamadı.', 'warning');
    }
  };

  const handleConvertWorkOrder = async (id: number) => {
    try {
      const res = await urbanCbsService.convertTicketToWorkOrder(id);
      showToast(`${res.ticketNo} bildirimi için ${res.workOrderNo} nolu CMMS Bakım İş Emri oluşturuldu.`);
      queryClient.invalidateQueries({ queryKey: ['urban-citizen-requests'] });
      queryClient.invalidateQueries({ queryKey: ['maintenances'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'İş emri oluşturulamadı.', 'warning');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="CBS Harita & Kent Varlıkları (Alo 153)"
        description="İlçe geneli saha kent mobilyaları, park/aydınlatma altyapısı ve Alo 153 / CİMER arıza kayıtları"
        icon={<MapPin className="w-5 h-5" />}
      />

      {/* Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-surface px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'map'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            CBS Harita & Altyapı / Kent Varlıkları ({urbanAssets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alo153')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'alo153'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" />
            Alo 153 & CİMER Arıza Entegrasyonu ({citizenTickets.length})
          </button>
        </div>

        {canWrite && (
          <div className="flex items-center gap-1.5">
            {activeTab === 'map' ? (
              <button
                type="button"
                onClick={() => setIsAddAssetOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                CBS Kent Varlığı Ekle
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsAddTicketOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Alo 153 / CİMER Bildirimi Kaydet
              </button>
            )}
          </div>
        )}
      </div>

      {activeTab === 'map' ? (
        <div className="space-y-3.5">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCatFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                catFilter === 'ALL'
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Tüm Katmanlar ({urbanAssets.length})
            </button>
            {Object.entries(CATEGORY_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCatFilter(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  catFilter === key ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {meta.icon}
                <span>{meta.label}</span>
              </button>
            ))}
          </div>

          {/* Interactive Gebze CBS Map + Inspector Split */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
            <div className="lg:col-span-2 bg-slate-900 rounded-xl border border-slate-800 p-3 relative overflow-hidden shadow-sm">
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-2 px-1">
                <span className="font-bold text-teal-400">
                  GEBZE BELEDİYESİ CBS (COĞRAFİ BİLGİ SİSTEMİ) CANLI KENT VARLIK KATMANI
                </span>
                <span className="font-mono text-slate-400">WGS84 • 40.79°N, 29.43°E</span>
              </div>

              <svg viewBox="0 0 800 360" className="w-full h-[310px] rounded-lg bg-slate-950 border border-slate-800/90">
                {/* Coordinate Grid Lines */}
                {[80, 160, 240, 320, 400, 480, 560, 640, 720].map((gx) => (
                  <line key={`vx-${gx}`} x1={gx} y1={0} x2={gx} y2={360} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                ))}
                {[60, 120, 180, 240, 300].map((gy) => (
                  <line key={`hy-${gy}`} x1={0} y1={gy} x2={800} y2={gy} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                ))}

                {/* Stylized Gebze Arterial Roads & Marmara Coastline */}
                <path d="M 0 335 Q 260 315 520 330 T 800 345 L 800 360 L 0 360 Z" fill="#0c4a6e" opacity="0.45" />
                <text x="640" y="352" fill="#38bdf8" fontSize="10" fontWeight="bold" opacity="0.8">
                  İZMİT KÖRFEZİ (ESKİHİSAR SAHİLİ)
                </text>
                {/* D-100 / E-5 Highway */}
                <path d="M 10 215 Q 320 195 790 175" stroke="#334155" strokeWidth="5" fill="none" />
                <path d="M 10 215 Q 320 195 790 175" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6 4" fill="none" />
                <text x="30" y="205" fill="#94a3b8" fontSize="9.5" fontWeight="bold">
                  D-100 KARAYOLU AKSI
                </text>

                {/* Neighborhood Reference Labels */}
                <text x="95" y="105" fill="#475569" fontSize="10" fontWeight="bold">BEYLİKBAĞI</text>
                <text x="410" y="65" fill="#475569" fontSize="10" fontWeight="bold">GAZİLER DAĞI</text>
                <text x="315" y="190" fill="#475569" fontSize="10" fontWeight="bold">TATLIKUYU VADİSİ</text>
                <text x="455" y="165" fill="#64748b" fontSize="10.5" fontWeight="bold">GEBZE KENT MEYDANI</text>
                <text x="560" y="140" fill="#475569" fontSize="10" fontWeight="bold">SULTAN ORHAN</text>
                <text x="430" y="298" fill="#475569" fontSize="10" fontWeight="bold">ESKİHİSAR</text>

                {/* Plot Urban Assets */}
                {filteredAssets.map((item) => {
                  const { x, y } = projectPoint(item.latitude, item.longitude);
                  const meta = CATEGORY_META[item.infraCategory] || CATEGORY_META.KENT_MOBILYASI;
                  const isSelected = selectedAsset?.id === item.id;
                  const needsMaint = item.conditionStatus.toLowerCase().includes('bakım');
                  return (
                    <g
                      key={item.id}
                      onClick={() => setSelectedAsset(item)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 16 : 11}
                        fill={needsMaint ? '#f43f5e' : meta.dot}
                        opacity={isSelected ? 0.35 : 0.2}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 7.5 : 6}
                        fill={needsMaint ? '#f43f5e' : meta.dot}
                        stroke="#ffffff"
                        strokeWidth={isSelected ? 2.5 : 1.5}
                      />
                      <text
                        x={x}
                        y={y - 11}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize="9.5"
                        fontWeight="bold"
                      >
                        {item.assetCode}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Asset CBS Inspector Card */}
            <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 flex flex-col justify-between">
              {selectedAsset ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                      {selectedAsset.assetCode}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                      {CATEGORY_META[selectedAsset.infraCategory]?.label || selectedAsset.infraCategory}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                    {selectedAsset.name}
                  </h3>
                  <div className="space-y-1.5 text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div><strong>Mahalle / Mevki:</strong> {selectedAsset.neighborhood} — {selectedAsset.streetOrPark}</div>
                    <div><strong>Sorumlu Müdürlük:</strong> {selectedAsset.departmentName}</div>
                    <div><strong>Fiziksel Durum:</strong> <span className="font-bold text-emerald-700">{selectedAsset.conditionStatus}</span></div>
                    <div><strong>CBS Koordinat:</strong> <span className="font-mono">{selectedAsset.latitude.toFixed(6)}, {selectedAsset.longitude.toFixed(6)}</span></div>
                    {selectedAsset.specsSummary && (
                      <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg text-[11px] mt-1">
                        <strong>Teknik Detay:</strong> {selectedAsset.specsSummary}
                      </div>
                    )}
                  </div>
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${selectedAsset.latitude}&mlon=${selectedAsset.longitude}#map=16/${selectedAsset.latitude}/${selectedAsset.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      OpenStreetMap'te Aç <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setTInfraId(String(selectedAsset.id));
                        setTNeigh(selectedAsset.neighborhood);
                        setIsAddTicketOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100"
                    >
                      Arıza Bildir
                    </button>
                  </div>
                </div>
              ) : (
                <div className="my-auto text-center text-xs text-slate-500 p-4">
                  <MapPin className="w-8 h-8 text-teal-600 mx-auto mb-2" />
                  <p className="font-bold text-slate-800 dark:text-white">CBS Nokta Denetçisi</p>
                  <p className="mt-1">
                    Sol taraftaki harita üzerinden herhangi bir aydınlatma, park, kent mobilyası veya altyapı noktasına tıklayarak koordinat ve teknik detaylarını inceleyebilirsiniz.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* CBS Assets Table */}
          <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">CBS Kodu</th>
                    <th className="px-3 py-2">Katman</th>
                    <th className="px-3 py-2">Kent / Altyapı Varlığı</th>
                    <th className="px-3 py-2">Mahalle & Konum</th>
                    <th className="px-3 py-2">Koordinat (Lat, Lng)</th>
                    <th className="px-3 py-2">Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAssets.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => setSelectedAsset(a)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="px-3 py-2 font-mono font-bold text-teal-700">{a.assetCode}</td>
                      <td className="px-3 py-2">{CATEGORY_META[a.infraCategory]?.label || a.infraCategory}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{a.name}</td>
                      <td className="px-3 py-2 text-slate-600">{a.neighborhood} — {a.streetOrPark}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                        {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            a.conditionStatus.toLowerCase().includes('bakım')
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {a.conditionStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* TAB 2: ALO 153 & CİMER VATANDAŞ BİLDİRİMLERİ */
        <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">Başvuru No & Kanal</th>
                  <th className="px-3 py-2.5">Vatandaş (KVKK) & Mahalle</th>
                  <th className="px-3 py-2.5">İlgili CBS Varlığı & Arıza Özeti</th>
                  <th className="px-3 py-2.5 text-center">Durum</th>
                  <th className="px-3 py-2.5 text-right">CMMS İş Emri Entegrasyonu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {citizenTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-indigo-700">{t.ticketNo}</div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {t.sourceChannel}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{t.citizenMaskedName}</div>
                      <div className="text-[11px] text-slate-500">{t.neighborhood} • {t.createdAt}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {t.infraCode && (
                        <span className="font-mono text-[10.5px] font-bold text-teal-700 mr-1.5">
                          [{t.infraCode}]
                        </span>
                      )}
                      <span className="text-slate-800 dark:text-slate-200">{t.issueSummary}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      {t.status === 'IS_EMRI_ACILDI' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> İş Emri Açıldı
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          <AlertTriangle className="w-3 h-3" /> Müdahale Bekliyor
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {t.linkedMaintenanceOrderNo ? (
                        <span className="font-mono text-xs font-bold text-emerald-700">
                          {t.linkedMaintenanceOrderNo}
                        </span>
                      ) : (
                        canWrite && (
                          <button
                            type="button"
                            onClick={() => handleConvertWorkOrder(t.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold"
                          >
                            <Wrench className="w-3 h-3" />
                            Bakım İş Emrine Dönüştür
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add CBS Urban Asset */}
      <Modal
        isOpen={isAddAssetOpen}
        onClose={() => setIsAddAssetOpen(false)}
        title="Yeni CBS Altyapı / Kent Varlığı Tanımla"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateAsset} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Varlık / Tesis Adı *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Örn: Osman Yılmaz Parkı Solar Aydınlatma ve Kamera Direği"
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CBS Katmanı</label>
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                {Object.entries(CATEGORY_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mahalle</label>
              <input
                type="text"
                value={newNeigh}
                onChange={(e) => setNewNeigh(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cadde / Park</label>
              <input
                type="text"
                value={newStreet}
                onChange={(e) => setNewStreet(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Enlem (Lat)</label>
              <input
                type="text"
                value={newLat}
                onChange={(e) => setNewLat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Boylam (Lng)</label>
              <input
                type="text"
                value={newLng}
                onChange={(e) => setNewLng(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Teknik Özellik Özeti</label>
            <input
              type="text"
              value={newSpecs}
              onChange={(e) => setNewSpecs(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setIsAddAssetOpen(false)} className="px-3 py-1.5 rounded-lg text-slate-600">İptal</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-teal-600 text-white font-bold">CBS Haritasına Kaydet</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Alo 153 / CİMER Ticket */}
      <Modal
        isOpen={isAddTicketOpen}
        onClose={() => setIsAddTicketOpen(false)}
        title="Alo 153 / CİMER Vatandaş Arıza Bildirimi Kaydet"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Başvuru Kanalı</label>
              <select value={tChannel} onChange={(e) => setTChannel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="ALO_153">Alo 153 Çözüm Merkezi</option>
                <option value="CIMER">CİMER Başvurusu</option>
                <option value="MOBIL_BELEDIYE">Gebze Mobil Belediye</option>
                <option value="MUHTARLIK">Muhtarlık Bilgi Sistemi</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Öncelik</label>
              <select value={tPriority} onChange={(e) => setTPriority(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
                <option value="NORMAL">Normal</option>
                <option value="KRITIK">Kritik / Acil Saha Müdahalesi</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vatandaş Adı Soyadı (KVKK Maskelenir)</label>
              <input type="text" value={tCitizen} onChange={(e) => setTCitizen(e.target.value)} placeholder="Örn: Ali Veli" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mahalle</label>
              <input type="text" value={tNeigh} onChange={(e) => setTNeigh(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">İlgili CBS Kent Varlığı (Opsiyonel)</label>
            <select value={tInfraId} onChange={(e) => setTInfraId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white">
              <option value="">Seçiniz...</option>
              {urbanAssets.map((u) => (
                <option key={u.id} value={u.id}>{u.assetCode} — {u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Arıza / Talep Açıklaması *</label>
            <textarea rows={2} required value={tIssue} onChange={(e) => setTIssue(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setIsAddTicketOpen(false)} className="px-3 py-1.5 rounded-lg text-slate-600">İptal</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-amber-600 text-white font-bold">Bildirimi Kaydet</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
