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
  Scale,
  FileSignature,
} from 'lucide-react';
import { omisService } from '../../services/omisService';
import { hierarchyService } from '../../services/hierarchyService';
import { tasinirCodeService } from '../../services/tasinirCodeService';
import { PageHeader } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';
import { formatCurrency } from '../../components/common/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

type OmisTab = 'ornek7' | 'ornek1' | 'ornek2' | 'ornek8' | 'ornek14' | 'reconciliation' | 'extraForms';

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

  const { data: reconciliationData, isLoading: isRecLoading } = useQuery({
    queryKey: ['omis-reconciliation'],
    queryFn: omisService.getReconciliation,
    enabled: activeTab === 'reconciliation',
  });

  const { data: extraFormsData, isLoading: isExtraLoading } = useQuery({
    queryKey: ['omis-extra-forms'],
    queryFn: omisService.getExtraForms,
    enabled: activeTab === 'extraForms',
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
    <div className="space-y-4">
      <PageHeader
        className="print:hidden"
        title="OMİS E-Taşınır & Resmi Defter Yönetimi"
        description="Örnek-1, Örnek-2, Örnek-7, Örnek-8, Örnek-14 defter ve taşınır–muhasebe mutabakat belgeleri"
        icon={<ClipboardList className="w-5 h-5" />}
        actions={
          <>
            {activeTab === 'ornek7' && canWrite && (
              <button
                type="button"
                onClick={() => setIsNewReqOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni İstek / Devir Belgesi
              </button>
            )}
            {activeTab !== 'ornek7' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-900 hover:bg-brand-800 text-white text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-teal-400" />
                Resmi Belge Yazdır (A4)
              </button>
            )}
          </>
        }
      />

      {/* Top OMİS Module Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-surface px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ornek7' as OmisTab, label: 'Örnek-7: Taşınır İstek & Devir', icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
            { id: 'ornek1' as OmisTab, label: 'Örnek-1: Tüketim Defteri (150)', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'ornek2' as OmisTab, label: 'Örnek-2: Dayanıklı Taşınır Defteri', icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'ornek8' as OmisTab, label: 'Örnek-8: Oda Kapı Listesi (A4)', icon: <DoorClosed className="w-3.5 h-3.5" /> },
            { id: 'ornek14' as OmisTab, label: 'Örnek-14: Yönetim Hesabı Cetveli', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
            { id: 'reconciliation' as OmisTab, label: 'Taşınır–Muhasebe Mutabakatı', icon: <Scale className="w-3.5 h-3.5" /> },
            { id: 'extraForms' as OmisTab, label: 'Ek Tutanaklar (Örnek-9/10/11)', icon: <FileSignature className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-teal-600 text-white'
                  : 'bg-subtle text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ÖRNEK-7 TAŞINIR İSTEK & AMBARLAR ARASI DEVİR */}
      {activeTab === 'ornek7' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800">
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

          <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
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
        <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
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
        <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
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
          <div className="bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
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
          <div className="bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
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

      {/* TAB 6: TAŞINIR – MUHASEBE MUTABAKATI & DÖNEMSEL AMORTİSMAN */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-4">
          <div className="bg-surface p-5 rounded-xl border border-slate-200/90 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Sayıştay Denetimi Esaslı Taşınır – 5018 Muhasebe Mutabakat Cetveli ({reconciliationData?.fiscalYear || 2026})
                </h2>
                <p className="text-xs text-slate-500">
                  150 / 253 / 254 / 255 hesap gruplarında fiziki envanter kayıt toplamı ile muhasebe yevmiye (Açılış + Tahakkuk) defter bakiyesi karşılaştırması
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  Math.abs(reconciliationData?.totalDifference || 0) < 1
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                Toplam Fark: {formatCurrency(reconciliationData?.totalDifference || 0)}
              </span>
            </div>

            {isRecLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Mutabakat hesaplanıyor...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 text-slate-700 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="px-3 py-2">Hesap Grubu</th>
                      <th className="px-3 py-2 text-right">Varlık Adedi</th>
                      <th className="px-3 py-2 text-right">Taşınır Envanter Bakiyesi</th>
                      <th className="px-3 py-2 text-right">Muhasebe Defter Bakiyesi</th>
                      <th className="px-3 py-2 text-right">Fark</th>
                      <th className="px-3 py-2 text-right">Birikmiş Amort. (257)</th>
                      <th className="px-3 py-2 text-right">Net Defter Değeri</th>
                      <th className="px-3 py-2 text-center">Mutabakat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(reconciliationData?.rows || []).map((r) => (
                      <tr key={r.accountCode} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{r.accountName}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{r.assetCount.toLocaleString('tr-TR')}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(r.inventoryBalance)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-indigo-700">
                          {formatCurrency(r.accountingBalance)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                          {formatCurrency(r.difference)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-amber-700">
                          {formatCurrency(r.accumulatedDepreciation)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-teal-700">
                          {formatCurrency(r.netBookValue)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.reconciled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {r.reconciled ? 'MUTABIK' : 'FARK VAR'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-surface p-5 rounded-xl border border-slate-200/90 dark:border-slate-800">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-3">
              Dönemsel Amortisman Tahakkuk Defteri (630.01.07 Borç / 257 Alacak)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                  <tr>
                    <th className="px-3 py-2">Dönem & Fiş No</th>
                    <th className="px-3 py-2">Hesap</th>
                    <th className="px-3 py-2">Borç / Alacak Yevmiye</th>
                    <th className="px-3 py-2 text-right">Brüt Maliyet</th>
                    <th className="px-3 py-2 text-right">Dönem Amortismanı</th>
                    <th className="px-3 py-2 text-right">Birikmiş Amort.</th>
                    <th className="px-3 py-2 text-right">Net Defter Değeri</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reconciliationData?.depreciationEntries || []).map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2 font-mono font-bold text-teal-700">{d.voucherNo} ({d.periodCode})</td>
                      <td className="px-3 py-2 font-mono font-bold">{d.accountCode}</td>
                      <td className="px-3 py-2 text-[11px]">
                        <div className="text-emerald-800 font-semibold">{d.debitAccount}</div>
                        <div className="text-slate-500">{d.creditAccount}</div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{formatCurrency(d.grossCostTotal)}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-amber-700">{formatCurrency(d.periodDepreciation)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatCurrency(d.accumulatedDepreciation)}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">{formatCurrency(d.netBookValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: EK RESMİ TMY TUTANAKLARI (ÖRNEK-9 MUAYENE KABUL, ÖRNEK-10 KAYITTAN DÜŞME, ÖRNEK-11 DEVİR TESLİM) */}
      {activeTab === 'extraForms' && (
        <div className="space-y-4">
          {isExtraLoading ? (
            <div className="p-8 bg-white rounded-xl border text-center text-xs text-slate-400">Resmi tutanak verileri yükleniyor...</div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              <div className="bg-surface p-5 rounded-xl border border-slate-200/90 dark:border-slate-800">
                <h3 className="text-xs font-extrabold uppercase text-teal-800 mb-2">
                  Örnek-9: Muayene ve Kabul Komisyonu Tutanakları ({(extraFormsData?.ornek9MuayeneKabul || []).length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Sipariş / Kabul No</th>
                        <th className="px-3 py-2">Mal / Hizmet Konusu</th>
                        <th className="px-3 py-2">Yüklenici Firma</th>
                        <th className="px-3 py-2">Müdürlük</th>
                        <th className="px-3 py-2 text-right">Kabul Tutarı</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(extraFormsData?.ornek9MuayeneKabul || []).map((row) => (
                        <tr key={String(row.id)}>
                          <td className="px-3 py-2 font-mono font-bold text-teal-700">{String(row.orderNo)}</td>
                          <td className="px-3 py-2 font-medium">{String(row.title)}</td>
                          <td className="px-3 py-2">{String(row.supplierName)}</td>
                          <td className="px-3 py-2">{String(row.departmentName)}</td>
                          <td className="px-3 py-2 text-right font-mono font-bold">{formatCurrency(Number(row.amount || 0))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-surface p-5 rounded-xl border border-slate-200/90 dark:border-slate-800">
                <h3 className="text-xs font-extrabold uppercase text-amber-800 mb-2">
                  Örnek-10: Kayıttan Düşme Teklif ve Komisyon Onay Tutanakları ({(extraFormsData?.ornek10KayittanDusme || []).length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Tutanak No</th>
                        <th className="px-3 py-2">Taşınır</th>
                        <th className="px-3 py-2">Tür & Gerekçe</th>
                        <th className="px-3 py-2 text-center">Komisyon İmzası</th>
                        <th className="px-3 py-2 text-center">Durum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(extraFormsData?.ornek10KayittanDusme || []).map((row) => (
                        <tr key={String(row.id)}>
                          <td className="px-3 py-2 font-mono font-bold text-amber-700">{String(row.requestNumber)}</td>
                          <td className="px-3 py-2">{String(row.targetCode)} — {String(row.targetName)}</td>
                          <td className="px-3 py-2">{String(row.justification)}</td>
                          <td className="px-3 py-2 text-center font-mono font-bold">{String(row.signedMembers)}/{String(row.totalMembers)} İmza</td>
                          <td className="px-3 py-2 text-center">{String(row.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-surface p-5 rounded-xl border border-slate-200/90 dark:border-slate-800">
                <h3 className="text-xs font-extrabold uppercase text-indigo-800 mb-2">
                  Örnek-11: Ambar ve Birimler Arası Devir-Teslim Hareket Tutanakları ({(extraFormsData?.ornek11DevirTeslim || []).length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Varlık</th>
                        <th className="px-3 py-2">Hareket</th>
                        <th className="px-3 py-2">Teslim Eden Birim ➔ Alan Birim</th>
                        <th className="px-3 py-2">Tarih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(extraFormsData?.ornek11DevirTeslim || []).map((row) => (
                        <tr key={String(row.id)}>
                          <td className="px-3 py-2 font-mono font-bold">{String(row.assetCode)} — {String(row.assetName)}</td>
                          <td className="px-3 py-2">{String(row.movementType)}</td>
                          <td className="px-3 py-2">{String(row.fromUnit)} ➔ {String(row.toUnit)}</td>
                          <td className="px-3 py-2 font-mono">{String(row.movedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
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
