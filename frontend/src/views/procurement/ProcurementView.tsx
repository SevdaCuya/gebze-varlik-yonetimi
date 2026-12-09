import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';
import { hierarchyService } from '../../services/hierarchyService';
import { tasinirCodeService } from '../../services/tasinirCodeService';
import { formatCurrency } from '../../components/common/formatters';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/PageHeader';
import { AsyncSearchSelect, AsyncSearchSelectItem } from '../../components/common/AsyncSearchSelect';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { ProcurementOrder } from '../../types/procurement';
import {
  ShoppingCart,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  Plus,
  Landmark,
  Download,
  FileCheck2,
  BookCheck,
} from 'lucide-react';

export const ProcurementView: React.FC = () => {
  const { canWrite } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'orders' | 'accounting'>('orders');
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create Order Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDeptId, setNewDeptId] = useState<string>('');
  const [newType, setNewType] = useState('Doğrudan Temin (4734 / 22-d)');
  const [newSupplier, setNewSupplier] = useState('DMO (Devlet Malzeme Ofisi)');
  const [newBudget, setNewBudget] = useState<number>(0);
  const [newDesc, setNewDesc] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Receive & Post to Accounting Modal state
  const [orderToReceive, setOrderToReceive] = useState<ProcurementOrder | null>(null);
  const [recAmount, setRecAmount] = useState<number>(0);
  const [recTifCode, setRecTifCode] = useState('255.02.05.01');
  const [recInvoiceNo, setRecInvoiceNo] = useState('');
  const [recNotes, setRecNotes] = useState('');

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: hierarchyService.getDepartments,
  });

  const {
    data: ordersData,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['procurement'],
    queryFn: () => enterpriseService.getProcurement({ size: 100 }),
  });
  const orders = ordersData?.items || [];

  const { data: accounting, isLoading: isAccLoading } = useQuery({
    queryKey: ['procurement-accounting'],
    queryFn: enterpriseService.getAccountingSummary,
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

  // KPIs
  const kpis = useMemo(() => {
    const total = orders.length;
    const delivered = orders.filter((o) => o.status === 'TESLIM_ALINDI').length;
    const pending = orders.filter((o) => o.status !== 'TESLIM_ALINDI').length;
    const totalBudget = orders.reduce((sum, o) => sum + (o.finalAmount || o.estimatedBudget || 0), 0);
    return { total, delivered, pending, totalBudget };
  }, [orders]);

  const filteredData = useMemo(() => {
    return orders.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!globalFilter) return true;
      const q = globalFilter.toLowerCase();
      return (
        item.orderNo?.toLowerCase().includes(q) ||
        item.title?.toLowerCase().includes(q) ||
        item.supplierName?.toLowerCase().includes(q) ||
        item.departmentName?.toLowerCase().includes(q) ||
        item.procurementType?.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, globalFilter]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast('Lütfen satın alma talep başlığını giriniz.', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const res = await enterpriseService.createProcurementOrder({
        title: newTitle.trim(),
        departmentId: newDeptId ? Number(newDeptId) : undefined,
        procurementType: newType,
        supplierName: newSupplier.trim(),
        estimatedBudget: newBudget,
        description: newDesc.trim(),
      });
      showToast(`${res.orderNo} nolu satın alma talebi oluşturuldu.`);
      setIsCreateOpen(false);
      setNewTitle('');
      setNewBudget(0);
      setNewDesc('');
      queryClient.invalidateQueries({ queryKey: ['procurement'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Talep oluşturulamadı.', 'warning');
    } finally {
      setIsSaving(false);
    }
  };

  const openReceiveModal = (order: ProcurementOrder) => {
    setOrderToReceive(order);
    setRecAmount(order.finalAmount || order.estimatedBudget || 0);
    setRecTifCode('255.02.05.01');
    setRecInvoiceNo(`FTR-2026-${String(Date.now()).slice(-6)}`);
    setRecNotes('');
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToReceive) return;
    setIsSaving(true);
    try {
      const res = await enterpriseService.receiveProcurementOrder(orderToReceive.id, {
        finalAmount: recAmount,
        tifAccountCode: recTifCode,
        invoiceNo: recInvoiceNo,
        notes: recNotes,
      });
      showToast(
        `${orderToReceive.orderNo} teslim alındı ve ${res.voucherNo} nolu 5018/MYS Muhasebe Yevmiye Fişi oluşturuldu.`
      );
      setOrderToReceive(null);
      queryClient.invalidateQueries({ queryKey: ['procurement'] });
      queryClient.invalidateQueries({ queryKey: ['procurement-accounting'] });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Muhasebeleştirme hatası.', 'warning');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Satın Alma & MYS / 5018 Muhasebe Entegrasyonu"
        description="Doğrudan temin, ihale talepleri, kabul fişleri ve 5018 sayılı kanun kapsamında MYS muhasebe entegrasyonu"
        icon={<ShoppingCart className="w-5 h-5" />}
        actions={
          <>
            {activeTab === 'accounting' && (
              <button
                type="button"
                onClick={() => window.open('/api/procurement/accounting-export', '_blank')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-subtle text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-teal-600" />
                MYS / Muhasebe CSV
              </button>
            )}

            {canWrite && activeTab === 'orders' && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                Yeni Satın Alma Talebi
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                refetch();
                queryClient.invalidateQueries({ queryKey: ['procurement-accounting'] });
              }}
              disabled={isRefetching}
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-teal-700 hover:bg-subtle border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
              title="Yenile"
              aria-label="Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${isRefetching ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-surface px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'orders'
                ? 'bg-teal-600 text-white'
                : 'bg-subtle text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Satın Alma & İhale Talepleri ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('accounting')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'accounting'
                ? 'bg-teal-600 text-white'
                : 'bg-subtle text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            Muhasebe Entegrasyonu (MYS / 5018) ({accounting?.vouchers?.length || 0})
          </button>
        </div>
      </div>

      {activeTab === 'orders' ? (
        <div className="space-y-3">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-4 border-t-blue-600">
              <div className="text-[10.5px] font-bold text-slate-500 uppercase">Toplam Tedarik</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {kpis.total} Sipariş
              </div>
            </div>
            <div className="p-3 bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-4 border-t-amber-500">
              <div className="text-[10.5px] font-bold text-amber-600 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3" /> Süreç Devam Eden
              </div>
              <div className="text-xl font-extrabold text-amber-700 mt-0.5 tabular-nums">{kpis.pending}</div>
            </div>
            <div className="p-3 bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-4 border-t-emerald-500">
              <div className="text-[10.5px] font-bold text-emerald-600 uppercase flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Teslim & Muhasebeleşen
              </div>
              <div className="text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">{kpis.delivered}</div>
            </div>
            <div className="p-3 bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-4 border-t-indigo-500">
              <div className="text-[10.5px] font-bold text-indigo-600 uppercase">Toplam Tedarik Bütçesi</div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formatCurrency(kpis.totalBudget)}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-surface p-3 rounded-xl border border-slate-200/90 dark:border-slate-800">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                id="procurement-search"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Sipariş no, başlık, firma veya müdürlük ara..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
              {['ALL', 'TESLIM_ALINDI', 'SIPARIS_VERILDI', 'TALEP_EDILDI'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    statusFilter === st
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL'
                    ? 'Tümü'
                    : st === 'TESLIM_ALINDI'
                    ? 'Teslim Alınanlar'
                    : st === 'SIPARIS_VERILDI'
                    ? 'Sipariş Verilenler'
                    : 'Talepler'}
                </button>
              ))}
            </div>
          </div>

          {/* Orders Table */}
          <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
            {isLoading ? (
              <div className="p-10 text-center text-slate-500 text-xs">Satın alma siparişleri yükleniyor...</div>
            ) : filteredData.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-xs">Kayıt bulunamadı.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3 py-2.5">Sipariş No</th>
                      <th className="px-3 py-2.5">Talep / İhale Başlığı</th>
                      <th className="px-3 py-2.5">Tedarik Türü</th>
                      <th className="px-3 py-2.5">Tedarikçi Firma</th>
                      <th className="px-3 py-2.5">Talep Eden Birim</th>
                      <th className="px-3 py-2.5 text-right">Tutar</th>
                      <th className="px-3 py-2.5 text-center">Durum</th>
                      <th className="px-3 py-2.5 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredData.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5 font-mono font-bold text-teal-700 whitespace-nowrap">
                          {order.orderNo}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-slate-100 max-w-xs truncate">
                          {order.title}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[11px]">{order.procurementType}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{order.supplierName}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{order.departmentName}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatCurrency(order.finalAmount || order.estimatedBudget)}
                        </td>
                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.status === 'TESLIM_ALINDI'
                                ? 'bg-emerald-100 text-emerald-800'
                                : order.status === 'SIPARIS_VERILDI'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {order.status !== 'TESLIM_ALINDI' && canWrite ? (
                            <button
                              type="button"
                              onClick={() => openReceiveModal(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              Teslim Al & Muhasebeleştir
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                              <BookCheck className="w-3.5 h-3.5" /> MYS İşlendi
                            </span>
                          )}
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
        /* TAB 2: MUHASEBE ENTEGRASYONU (MYS / 5018 MİZAN & YEVMİYE FİŞLERİ) */
        <div className="space-y-3.5">
          {/* 5018 Hesap Planı Mizan Özeti */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(accounting?.balances || []).map((b) => (
              <div
                key={b.accountCode}
                className="p-3.5 bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 border-l-4 border-l-teal-600"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-extrabold text-teal-700 dark:text-teal-400">
                    HESAP {b.accountCode}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600">
                    {b.assetCount.toLocaleString('tr-TR')} varlık
                  </span>
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono mt-1 tabular-nums">
                  {formatCurrency(b.totalBookValue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={b.accountTitle}>
                  {b.accountTitle}
                </div>
              </div>
            ))}
          </div>

          {/* MYS Yevmiye Fişleri Tablosu */}
          <div className="bg-surface rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide">
                  5018 / MYS Muhasebe Yevmiye ve Taşınır Entegrasyon Fişleri
                </h3>
                <p className="text-[11px] text-slate-500">
                  Teslim alınan satın alma siparişlerinin Borç (150/253/254/255) — Alacak (320.01 Satıcılar) yevmiye mutabakat kayıtları
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-teal-700">
                Toplam Fiş: {formatCurrency(accounting?.totalVouchersAmount || 0)}
              </span>
            </div>

            {isAccLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Muhasebe kayıtları yükleniyor...</div>
            ) : (accounting?.vouchers || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Henüz muhasebeleştirilmiş fiş bulunmuyor.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3 py-2">Yevmiye Fiş No & Aşama</th>
                      <th className="px-3 py-2">Resmi Taşınır Kodu</th>
                      <th className="px-3 py-2">Borç / Alacak Hesap Eşleşmesi</th>
                      <th className="px-3 py-2">Tedarikçi, Fatura & Vergi</th>
                      <th className="px-3 py-2 text-right">Tutar</th>
                      <th className="px-3 py-2 text-center">MYS Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(accounting?.vouchers || []).map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="font-mono font-bold text-indigo-700">{v.voucherNo}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9.5px] font-bold">
                              {v.voucherStage || 'TAHAKKUK'}
                            </span>
                            <span className="text-[10px] text-slate-400">{v.createdAt}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-teal-700 whitespace-nowrap">
                          {v.tifAccountCode}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-emerald-800 text-[11px]">B: {v.debitAccount}</div>
                          <div className="text-slate-500 text-[11px]">A: {v.creditAccount}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-800 dark:text-slate-200">{v.supplierName}</div>
                          <div className="text-[10.5px] font-mono text-slate-500">
                            Fatura: {v.invoiceNo || '-'}
                            {(v.vatAmount || 0) > 0 && ` • KDV: ${formatCurrency(v.vatAmount || 0)}`}
                            {(v.stampTaxAmount || 0) > 0 && ` • Damga: ${formatCurrency(v.stampTaxAmount || 0)}`}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatCurrency(v.amount)}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            MYS ONAYLI
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal 1: Yeni Satın Alma Talebi Oluştur */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Yeni Satın Alma / İhale Talebi Oluştur"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateOrder} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Talep / Alım Başlığı *</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Örn: Bilgi İşlem Müdürlüğü 25 Adet Kurumsal Laptop Alımı"
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Talep Eden Müdürlük</label>
              <select
                value={newDeptId}
                onChange={(e) => setNewDeptId(e.target.value)}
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
            <div>
              <label className="block font-semibold text-slate-700 mb-1">4734 Tedarik Usulü</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Doğrudan Temin (4734 / 22-d)">Doğrudan Temin (4734 / 22-d)</option>
                <option value="DMO Katalog Alımı">DMO Katalog Alımı</option>
                <option value="Açık İhale Usulü (4734 / 19)">Açık İhale Usulü (4734 / 19)</option>
                <option value="Pazarlık Usulü (4734 / 21)">Pazarlık Usulü (4734 / 21)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tedarikçi Firma</label>
              <input
                type="text"
                value={newSupplier}
                onChange={(e) => setNewSupplier(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Yaklaşık Maliyet / Bütçe (TL)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={newBudget}
                onChange={(e) => setNewBudget(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Teknik Şartname / Açıklama</label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-3.5 py-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold"
            >
              {isSaving ? 'Kaydediliyor...' : 'Satın Alma Talebini Kaydet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Teslim Al & 5018 MYS Muhasebeleştir */}
      <Modal
        isOpen={Boolean(orderToReceive)}
        onClose={() => setOrderToReceive(null)}
        title={`Kesin Kabul & Muhasebeleştir (${orderToReceive?.orderNo || ''})`}
        maxWidth="lg"
      >
        {orderToReceive && (
          <form onSubmit={handleReceiveSubmit} className="space-y-3.5 text-xs">
            <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-teal-950">
              <strong>{orderToReceive.title}</strong> — {orderToReceive.supplierName}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Resmi Taşınır (TİF / 5018) Borç Hesap Kodu *
              </label>
              <AsyncSearchSelect
                placeholder="Resmi Taşınır Kodu seçin (150 / 253 / 254 / 255)..."
                searchPlaceholder="Kod veya malzeme adı yazın..."
                value={recTifCode}
                loadOptions={loadTasinirOptions}
                onChange={(val) => setRecTifCode(val ? String(val) : '255.02.05.01')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fatura Numarası *</label>
                <input
                  type="text"
                  required
                  value={recInvoiceNo}
                  onChange={(e) => setRecInvoiceNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kesin Fatura Tutarı (TL) *</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={recAmount}
                  onChange={(e) => setRecAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Yevmiye / Muayene Kabul Notu</label>
              <input
                type="text"
                value={recNotes}
                onChange={(e) => setRecNotes(e.target.value)}
                placeholder="Muayene kabul komisyonu onayı ile teslim alındı..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setOrderToReceive(null)}
                className="px-3.5 py-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {isSaving ? 'Muhasebeleştiriliyor...' : 'Teslim Al & MYS Fişi Oluştur'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
