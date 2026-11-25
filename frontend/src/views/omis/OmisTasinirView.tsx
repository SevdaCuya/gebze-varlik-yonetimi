import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  BookOpen,
  DoorClosed,
  FileSpreadsheet,
  Plus,
  Printer,
  CheckCircle2,
  XCircle,
  ArrowRightLeft,
  Search,
  PackageCheck,
} from 'lucide-react';
import { omisService } from '../../services/omisService';
import { hierarchyService } from '../../services/hierarchyService';
import { tasinirCodeService } from '../../services/tasinirCodeService';
import { Modal } from '../../components/common/Modal';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

type OmisTab = 'ornek7' | 'ornek1' | 'ornek2' | 'ornek8' | 'ornek14';

export const OmisTasinirView: React.FC = () => {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<OmisTab>('ornek7');
  const [reqStatusFilter, setReqStatusFilter] = useState('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ornek2Acc, setOrnek2Acc] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<number>(1);
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');

  // New Requisition Modal (Örnek-7)
  const [isNewReqOpen, setIsNewReqOpen] = useState(false);
  const [reqType, setReqType] = useState('BIRIM_ICI_TALEP');
  const [reqTifCode, setReqTifCode] = useState('255.02.05.01');
  const [reqItemName, setReqItemName] = useState('');
  const [reqQty, setReqQty] = useState<number>(1);
  const [reqUnit, setReqUnit] = useState('Adet');
  const [reqSourceName, setReqSourceName] = useState('Merkez Taşınır Ana Ambarı');
  const [reqTargetDeptId, setReqTargetDeptId] = useState<string>('');
  const [reqJustification, setReqJustification] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ['all-rooms-omis'],
    queryFn: () => hierarchyService.getRooms({}),
    enabled: activeTab === 'ornek8',
  });

  const { data: requisitions = [], isLoading: isReqLoading } = useQuery({
    queryKey: ['omis-requisitions', reqStatusFilter],
    queryFn: () => omisService.getRequisitions({ status: reqStatusFilter }),
    enabled: activeTab === 'ornek7',
  });

  const { data: ornek1Rows = [], isLoading: isO1Loading } = useQuery({
    queryKey: ['omis-ornek1', ledgerSearch],
    queryFn: () => omisService.getOrnek1(ledgerSearch || undefined),
    enabled: activeTab === 'ornek1',
  });

  const { data: ornek2Rows = [], isLoading: isO2Loading } = useQuery({
    queryKey: ['omis-ornek2', ornek2Acc, ledgerSearch],
    queryFn: () => omisService.getOrnek2(ornek2Acc || undefined, ledgerSearch || undefined),
    enabled: activeTab === 'ornek2',
  });

  const { data: ornek8Data, isLoading: isO8Loading } = useQuery({
    queryKey: ['omis-ornek8', selectedRoomId],
    queryFn: () => omisService.getOrnek8RoomList(selectedRoomId),
    enabled: activeTab === 'ornek8' && selectedRoomId > 0,
  });

  const { data: ornek14Data, isLoading: isO14Loading } = useQuery({
    queryKey: ['omis-ornek14', selectedDeptId],
    queryFn: () => omisService.getOrnek14(selectedDeptId ? Number(selectedDeptId) : undefined),
    enabled: activeTab === 'ornek14',
  });

  const loadTasinirOptions = async (q: string): Promise<AsyncSearchSelectItem[]> => {
    const res = await tasinirCodeService.search({ q: q || undefined, size: 12 });
    return res.items.map((tc) => ({
      id: tc.fullCode,
      label: `${tc.fullCode} — ${tc.name}`,
      subLabel: tc.fullPath || tc.accountGroup,
      badge: tc.accountCode,
    }));
  };

  const handleCreateReq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqItemName.trim()) {
      showToast('Lütfen talep edilen malzeme/demirbaş adını giriniz.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const res = await omisService.createRequisition({
        requestType: reqType,
        tifCode: reqTifCode,
        itemName: reqItemName.trim(),
        quantity: reqQty,
        unit: reqUnit,
        sourceDepartmentName: reqSourceName.trim(),
        targetDepartmentId: reqTargetDeptId ? Number(reqTargetDeptId) : undefined,
        justification: reqJustification.trim(),
      });
      showToast(`${res.requestNo} nolu Örnek-7 Taşınır İstek / Devir Belgesi oluşturuldu.`);
      setIsNewReqOpen(false);
      setReqItemName('');
      setReqJustification('');
      queryClient.invalidateQueries({ queryKey: ['omis-requisitions'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Talep oluşturulamadı.', 'warning');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDecide = async (id: number, status: 'ONAYLANDI' | 'KARSILANDI' | 'REDDEDILDI') => {
    try {
      await omisService.decideRequisition(id, {
        status,
        decisionNote:
          status === 'KARSILANDI'
            ? 'Taşınır ambar çıkış fişi (TİF) düzenlenerek teslim edildi.'
            : status === 'ONAYLANDI'
            ? 'Harcama yetkilisi tarafından onaylandı.'
            : 'Talep reddedildi.',
      });
      showToast(`Örnek-7 talep durumu '${status}' olarak güncellendi.`);
      queryClient.invalidateQueries({ queryKey: ['omis-requisitions'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'İşlem başarısız.', 'warning');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Top OMİS Module Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-white dark:bg-[#111c33] px-4 py-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ornek7' as OmisTab, label: 'Örnek-7: Taşınır İstek & Devir', icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
            { id: 'ornek1' as OmisTab, label: 'Örnek-1: Tüketim Defteri (150)', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'ornek2' as OmisTab, label: 'Örnek-2: Dayanıklı Taşınır Defteri', icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'ornek8' as OmisTab, label: 'Örnek-8: Oda Kapı Listesi (A4)', icon: <DoorClosed className="w-3.5 h-3.5" /> },
            { id: 'ornek14' as OmisTab, label: 'Örnek-14: Yönetim Hesabı Cetveli', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === 'ornek7' && canWrite && (
            <button
              type="button"
              onClick={() => setIsNewReqOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Yeni İstek / Devir Belgesi
            </button>
          )}
          {activeTab !== 'ornek7' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5 text-teal-400" />
              Resmi Belge Yazdır (A4)
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: ÖRNEK-7 TAŞINIR İSTEK & AMBARLAR ARASI DEVİR */}
      {activeTab === 'ornek7' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-white dark:bg-[#111c33] p-3 rounded-xl border border-slate-200/90 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              OMİS E-Taşınır İstek Belgeleri (Örnek-7) & Ambarlar Arası Devir Talepleri ({requisitions.length})
            </span>
            <div className="flex items-center gap-1 text-xs">
              {['ALL', 'BEKLIYOR', 'ONAYLANDI', 'KARSILANDI', 'REDDEDILDI'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReqStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    reqStatusFilter === st
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                  }`}
                >
                  {st === 'ALL' ? 'Tümü' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-3 py-2.5">Belge No & Tarih</th>
                    <th className="px-3 py-2.5">Talep Türü & TİF Kodu</th>
                    <th className="px-3 py-2.5">Malzeme / Demirbaş & Miktar</th>
                    <th className="px-3 py-2.5">Kaynak Ambar ➔ Talep Eden Birim</th>
                    <th className="px-3 py-2.5 text-center">Durum</th>
                    <th className="px-3 py-2.5 text-right">Karar / İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isReqLoading ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">Yükleniyor...</td></tr>
                  ) : requisitions.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">Talep kaydı bulunamadı.</td></tr>
                  ) : (
                    requisitions.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-mono font-bold text-teal-700">{r.requestNo}</div>
                          <div className="text-[10.5px] text-slate-400">{r.createdAt}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold">
                            {r.requestType === 'AMBAR_DEVIR'
                              ? 'Ambarlar Arası Devir'
                              : r.requestType === 'MUDURLUK_ARASI_DEVIR'
                              ? 'Müdürlükler Arası Devir'
                              : 'Birim İçi Taşınır İsteği'}
                          </span>
                          <div className="font-mono text-[10.5px] text-slate-500 mt-0.5">{r.tifCode || '-'}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">{r.itemName}</div>
                          <div className="text-[11px] text-slate-500">
                            Miktar: <strong className="text-slate-800">{r.quantity} {r.unit}</strong> &bull; Talep Eden: {r.requestedBy}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div className="text-slate-500">{r.sourceDepartmentName || 'Ana Ambar'}</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">➔ {r.targetDepartmentName}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === 'KARSILANDI'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'ONAYLANDI'
                                ? 'bg-blue-100 text-blue-800'
                                : r.status === 'REDDEDILDI'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {canWrite && (r.status === 'BEKLIYOR' || r.status === 'ONAYLANDI') ? (
                            <div className="inline-flex items-center gap-1">
                              {r.status === 'BEKLIYOR' && (
                                <button
                                  type="button"
                                  onClick={() => handleDecide(r.id, 'ONAYLANDI')}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-semibold"
                                >
                                  <CheckCircle2 className="w-3 h-3" /> Onayla
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDecide(r.id, 'KARSILANDI')}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-semibold"
                              >
                                <PackageCheck className="w-3 h-3" /> Karşıla (Teslim)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDecide(r.id, 'REDDEDILDI')}
                                className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                title="Reddet"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">{r.approvedBy || '-'}</span>
                          )}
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

      {/* TAB 2: ÖRNEK-1 TÜKETİM MALZEMELERİ DEFTERİ (150) */}
      {activeTab === 'ornek1' && (
        <div className="bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
            <div>
              <div className="text-xs font-bold text-teal-700 uppercase">TAŞINIR MAL YÖNETMELİĞİ — ÖRNEK: 1</div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                TÜKETİM MALZEMELERİ DEFTERİ (150 İLK MADDE VE MALZEMELER HESABI)
              </h2>
            </div>
            <div className="relative w-64 print:hidden">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="150 kod veya malzeme ara..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead className="bg-slate-100 text-slate-800 font-bold">
                <tr>
                  <th className="border border-slate-300 px-2.5 py-2 w-10 text-center">S.No</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-32">Taşınır Kodu</th>
                  <th className="border border-slate-300 px-2.5 py-2">Tüketim Malzemesinin Cinsi</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-44">Harcama Birimi</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-24">Giriş Tarihi</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-28 text-right">Birim / Tutar</th>
                </tr>
              </thead>
              <tbody>
                {isO1Loading ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">Defter yükleniyor...</td></tr>
                ) : (
                  ornek1Rows.map((row, i) => (
                    <tr key={String(row.id)}>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono">{i + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-teal-700">{String(row.tifCode)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{String(row.name)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{String(row.unitName)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{String(row.acquisitionDate)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-semibold">
                        {formatCurrency(Number(row.estimatedValue || 0))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ÖRNEK-2 DAYANIKLI TAŞINIRLAR DEFTERİ (253/254/255) */}
      {activeTab === 'ornek2' && (
        <div className="bg-white dark:bg-[#111c33] rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
            <div>
              <div className="text-xs font-bold text-teal-700 uppercase">TAŞINIR MAL YÖNETMELİĞİ — ÖRNEK: 2</div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                DAYANIKLI TAŞINIRLAR DEFTERİ (253 / 254 / 255 HESAP GRUPLARI)
              </h2>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <select
                value={ornek2Acc}
                onChange={(e) => setOrnek2Acc(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Tümü (253 / 254 / 255)</option>
                <option value="253">253 - Tesis, Makine ve Cihazlar</option>
                <option value="254">254 - Taşıtlar</option>
                <option value="255">255 - Demirbaşlar</option>
              </select>
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Sicil no, ad veya zimmetli ara..."
                className="w-52 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead className="bg-slate-100 text-slate-800 font-bold">
                <tr>
                  <th className="border border-slate-300 px-2.5 py-2 w-28">Sicil No</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-32">Taşınır Kodu</th>
                  <th className="border border-slate-300 px-2.5 py-2">Dayanıklı Taşınırın Cinsi & Özelliği</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-40">Zimmetli / Kullanım Yeri</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-24">Edinme</th>
                  <th className="border border-slate-300 px-2.5 py-2 w-28 text-right">Defter Değeri</th>
                </tr>
              </thead>
              <tbody>
                {isO2Loading ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">Defter yükleniyor...</td></tr>
                ) : (
                  ornek2Rows.map((row) => (
                    <tr key={String(row.id)}>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-blue-700">{String(row.code)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-teal-700">{String(row.tifCode)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{String(row.name)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5">{String(row.assignee)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono">{String(row.acquisitionDate)}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-semibold">
                        {formatCurrency(Number(row.estimatedValue || 0))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ÖRNEK-8 ODA / ORTAK ALAN DAYANIKLI TAŞINIRLAR KAPI LİSTESİ (A4) */}
      {activeTab === 'ornek8' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#111c33] p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Kapı Listesi (Örnek-8) Üretilecek Oda / Ortak Alanı Seçin:
            </span>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(Number(e.target.value))}
              className="w-80 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {rooms.map((rm) => (
                <option key={rm.id} value={rm.id}>
                  Oda {rm.roomNumber} — {rm.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white p-8 rounded-xl border border-slate-300 text-slate-900 print:border-none print:p-0">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-5">
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-slate-600">T.C. GEBZE BELEDİYESİ</div>
                <div className="text-base font-black uppercase mt-1">
                  DAYANIKLI TAŞINIRLAR LİSTESİ (ODA KAPI LİSTESİ — ÖRNEK: 8)
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  <strong>Yerleşke / Oda:</strong> {ornek8Data?.room?.buildingName} / {ornek8Data?.room?.floorName} / Oda {ornek8Data?.room?.roomNumber} ({ornek8Data?.room?.roomName})
                </div>
                <div className="text-xs text-slate-600">
                  <strong>Birim / Oda Sorumlusu:</strong> {ornek8Data?.room?.departmentName} &bull; {ornek8Data?.room?.responsiblePerson}
                </div>
              </div>
              <div className="flex flex-col items-center p-2 border border-slate-300 rounded-lg bg-white">
                <QRCodeSvg value={String(ornek8Data?.room?.qrCode || `ODA-${selectedRoomId}`)} size={72} />
                <span className="text-[9px] font-mono mt-1 font-bold">{String(ornek8Data?.room?.qrCode || '')}</span>
              </div>
            </div>

            {isO8Loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Oda listesi hazırlanıyor...</div>
            ) : (
              <table className="w-full text-left text-xs border-collapse border border-slate-400 mb-6">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2.5 py-1.5 w-10 text-center">S.No</th>
                    <th className="border border-slate-400 px-2.5 py-1.5 w-28">Sicil / Barkod</th>
                    <th className="border border-slate-400 px-2.5 py-1.5 w-28">Taşınır Kodu</th>
                    <th className="border border-slate-400 px-2.5 py-1.5">Dayanıklı Taşınırın Cinsi ve Özellikleri</th>
                    <th className="border border-slate-400 px-2.5 py-1.5 w-36">Zimmetli / Sorumlu</th>
                  </tr>
                </thead>
                <tbody>
                  {(ornek8Data?.items || []).map((it, idx) => (
                    <tr key={String(it.id)}>
                      <td className="border border-slate-400 px-2.5 py-1.5 text-center font-mono">{idx + 1}</td>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-mono font-bold">{String(it.code)}</td>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-mono">{String(it.tifCode)}</td>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-medium">{String(it.name)}</td>
                      <td className="border border-slate-400 px-2.5 py-1.5">{String(it.assignee)}</td>
                    </tr>
                  ))}
                  {(!ornek8Data?.items || ornek8Data.items.length === 0) && (
                    <tr>
                      <td colSpan={5} className="border border-slate-400 p-4 text-center text-slate-400">
                        Bu odada kayıtlı dayanıklı taşınır bulunmamaktadır.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}

            <div className="grid grid-cols-2 gap-10 pt-6 border-t border-slate-300 text-center text-xs">
              <div>
                <div className="font-bold">TAŞINIR KAYIT YETKİLİSİ</div>
                <div className="text-[11px] text-slate-500 mt-8">İmza / Tarih</div>
              </div>
              <div>
                <div className="font-bold">ODA / ORTAK ALAN SORUMLUSU</div>
                <div className="text-[11px] text-slate-500 mt-8">{String(ornek8Data?.room?.responsiblePerson || '')} — İmza</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ÖRNEK-14 HARCAMA BİRİMİ TAŞINIR YÖNETİM HESABI CETVELİ (SAYIŞTAY) */}
      {activeTab === 'ornek14' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#111c33] p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Harcama Birimi Seçimi (Örnek-14 Kesin Hesap Cetveli):
            </span>
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="w-80 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Tüm Belediye (Konsolide Taşınır Yönetim Hesabı)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white p-8 rounded-xl border border-slate-300 text-slate-900 print:border-none print:p-0">
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-600">T.C. GEBZE BELEDİYESİ</div>
              <div className="text-base font-black uppercase mt-1">
                HARCAMA BİRİMİ TAŞINIR YÖNETİM HESABI CETVELİ (ÖRNEK: 14)
              </div>
              <div className="text-xs text-slate-600 mt-1">
                <strong>Harcama Birimi:</strong> {ornek14Data?.departmentName} &bull; <strong>Mali Yıl:</strong> {ornek14Data?.fiscalYear || 2026}
              </div>
            </div>

            {isO14Loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Hesap cetveli hesaplanıyor...</div>
            ) : (
              <table className="w-full text-left text-xs border-collapse border border-slate-400 mb-6">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2.5 py-2 w-24">Hesap Kodu</th>
                    <th className="border border-slate-400 px-2.5 py-2">Taşınır Hesap Adı</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-right">Toplam Giriş Adedi</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-right">Yıl İçi Çıkış / Düşüm</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-right">Dönem Sonu Mevcudu</th>
                    <th className="border border-slate-400 px-2.5 py-2 text-right">Dönem Sonu Tutarı (TL)</th>
                  </tr>
                </thead>
                <tbody>
                  {(ornek14Data?.rows || []).map((r) => (
                    <tr key={r.accountCode}>
                      <td className="border border-slate-400 px-2.5 py-2 font-mono font-bold text-teal-800">{r.accountCode}</td>
                      <td className="border border-slate-400 px-2.5 py-2 font-semibold">{r.accountName}</td>
                      <td className="border border-slate-400 px-2.5 py-2 text-right font-mono">{r.totalQty.toLocaleString('tr-TR')}</td>
                      <td className="border border-slate-400 px-2.5 py-2 text-right font-mono text-rose-700">{r.disposedQty.toLocaleString('tr-TR')}</td>
                      <td className="border border-slate-400 px-2.5 py-2 text-right font-mono font-bold text-emerald-800">{r.activeQty.toLocaleString('tr-TR')}</td>
                      <td className="border border-slate-400 px-2.5 py-2 text-right font-mono font-bold">
                        {formatCurrency(r.endingAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-300 text-center text-xs">
              <div>
                <div className="font-bold">TAŞINIR KAYIT YETKİLİSİ</div>
                <div className="text-[11px] text-slate-500 mt-10">İmza / Mühür</div>
              </div>
              <div>
                <div className="font-bold">TAŞINIR KONTROL YETKİLİSİ</div>
                <div className="text-[11px] text-slate-500 mt-10">İmza / Tasdik</div>
              </div>
              <div>
                <div className="font-bold">HARCAMA YETKİLİSİ (MÜDÜR)</div>
                <div className="text-[11px] text-slate-500 mt-10">Onay / İmza</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Yeni Örnek-7 Taşınır İstek / Ambar Devir Belgesi */}
      <Modal
        isOpen={isNewReqOpen}
        onClose={() => setIsNewReqOpen(false)}
        title="Yeni OMİS Taşınır İstek / Ambar Devir Belgesi (Örnek-7)"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateReq} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">İşlem / Belge Türü</label>
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="BIRIM_ICI_TALEP">Birim İçi Taşınır İsteği (Örnek-7)</option>
                <option value="AMBAR_DEVIR">Ambarlar Arası Devir Talebi</option>
                <option value="MUDURLUK_ARASI_DEVIR">Müdürlükler Arası Devir Talebi</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Resmi Taşınır Kodu</label>
              <AsyncSearchSelect
                placeholder="Kod veya malzeme ara..."
                searchPlaceholder="150 / 253 / 254 / 255 ara..."
                value={reqTifCode}
                loadOptions={loadTasinirOptions}
                onChange={(v) => setReqTifCode(v ? String(v) : '255.02.05.01')}
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">İstenen Malzeme / Demirbaş Tanımı *</label>
            <input
              type="text"
              required
              value={reqItemName}
              onChange={(e) => setReqItemName(e.target.value)}
              placeholder="Örn: 16 GB RAM Dizüstü Bilgisayar veya A4 Fotokopi Kağıdı"
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Miktar *</label>
              <input
                type="number"
                min="1"
                value={reqQty}
                onChange={(e) => setReqQty(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ölçü Birimi</label>
              <select
                value={reqUnit}
                onChange={(e) => setReqUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Adet">Adet</option>
                <option value="Koli">Koli</option>
                <option value="Paket">Paket</option>
                <option value="Set">Set</option>
                <option value="Metre">Metre</option>
                <option value="Litre">Litre</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Talep Eden Müdürlük</label>
              <select
                value={reqTargetDeptId}
                onChange={(e) => setReqTargetDeptId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="">Müdürlük Seçin...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Kaynak Ambar / Veren Birim</label>
            <input
              type="text"
              value={reqSourceName}
              onChange={(e) => setReqSourceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">İhtiyaç / Devir Gerekçesi</label>
            <textarea
              rows={2}
              value={reqJustification}
              onChange={(e) => setReqJustification(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsNewReqOpen(false)}
              className="px-3.5 py-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold"
            >
              {isSaving ? 'Kaydediliyor...' : 'Örnek-7 İstek Belgesini Oluştur'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
