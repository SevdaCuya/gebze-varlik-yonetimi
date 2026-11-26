import React, { useState } from 'react';
import { X, Printer, ShieldAlert, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { approvalService } from '../../services/approvalService';
import { ApprovalRequest } from '../../types/approval';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';

interface DisposalApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  approvalRequest: ApprovalRequest | null;
}

export const DisposalApprovalModal: React.FC<DisposalApprovalModalProps> = ({
  isOpen,
  onClose,
  approvalRequest,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  const reqId = approvalRequest?.id;

  const { data: report } = useQuery({
    queryKey: ['approval-disposal-report', reqId],
    queryFn: () => (reqId ? approvalService.getDisposalReport(reqId) : Promise.reject('No id')),
    enabled: isOpen && !!reqId,
  });

  const { data: commissionSteps = [] } = useQuery({
    queryKey: ['approval-commission', reqId],
    queryFn: () => (reqId ? approvalService.getCommissionSignatures(reqId) : Promise.resolve([])),
    enabled: isOpen && !!reqId,
  });

  const signCommissionMutation = useMutation({
    mutationFn: ({ stepOrder, approve, notes }: { stepOrder: number; approve: boolean; notes?: string }) => {
      if (!reqId) throw new Error('Talep bulunamadı.');
      return approvalService.signCommissionStep(reqId, { stepOrder, approve, notes });
    },
    onSuccess: () => {
      showToast('Komisyon imza adımı kaydedildi.', 'success');
      queryClient.invalidateQueries({ queryKey: ['approval-commission', reqId] });
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
    },
    onError: (err: Error) => {
      showToast(err?.message || 'Komisyon imzası kaydedilemedi.', 'error');
    },
  });

  const decideMutation = useMutation({
    mutationFn: ({ approve, reason }: { approve: boolean; reason?: string }) => {
      if (!reqId) throw new Error('Talep bulunamadı.');
      return approvalService.decideRequest(reqId, { approve, reason });
    },
    onSuccess: (_, variables) => {
      showToast(
        variables.approve
          ? 'Onay talebi başarıyla kabul edildi ve varlık durumu güncellendi.'
          : 'Onay talebi reddedildi.',
        variables.approve ? 'success' : 'info'
      );
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['approval-disposal-report', reqId] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err: Error) => {
      showToast(err?.message || 'Karar verilirken bir hata oluştu.', 'error');
    },
  });

  if (!isOpen || !approvalRequest) return null;

  const isPending = approvalRequest.status === 'PENDING';
  const isRequester = user?.id === approvalRequest.requesterId;
  const canDecide = isPending && !isRequester && (user?.role === 'ADMIN' || user?.role === 'DEPT_MANAGER');

  const handlePrint = () => {
    window.print();
  };

  const formattedCost = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    report?.cost || 0
  );
  const formattedDepr = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    report?.accumulatedDepreciation || 0
  );
  const formattedNet = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    report?.netBookValue || 0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header - Not printed */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Kayıttan Düşme Teklif ve Onay Tutanağı ({approvalRequest.requestTypeLabel})
              </h2>
              <p className="text-xs text-slate-500">
                Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              Yazdır (A4)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Four-Eyes Decision Bar (If Pending) */}
        {isPending && (
          <div className="p-4 bg-amber-50/80 border-b border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                <strong>Dört Göz Kuralı:</strong> Bu talep onay beklemektedir. Talep eden kişi (
                <span className="font-semibold">{approvalRequest.requesterName}</span>) kendi talebini onaylayamaz.
              </span>
            </div>
            {canDecide ? (
              <div className="flex items-center gap-2 shrink-0">
                {!showRejectInput ? (
                  <>
                    <button
                      type="button"
                      onClick={() => decideMutation.mutate({ approve: true })}
                      disabled={decideMutation.isPending}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Onayla
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRejectInput(true)}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reddet
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Red gerekçesi..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="px-2.5 py-1 text-xs border border-rose-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => decideMutation.mutate({ approve: false, reason: rejectReason })}
                      disabled={decideMutation.isPending || !rejectReason.trim()}
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg"
                    >
                      Onayla & Reddet
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRejectInput(false)}
                      className="p-1 text-slate-500 hover:text-slate-700 text-xs"
                    >
                      İptal
                    </button>
                  </div>
                )}
              </div>
            ) : isRequester ? (
              <span className="text-xs bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md font-medium">
                Kendi talebiniz (Onay yetkiniz yok)
              </span>
            ) : (
              <span className="text-xs bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md font-medium">
                Onay yetkiniz bulunmamaktadır
              </span>
            )}
          </div>
        )}

        {/* Printable Body */}
        <div className="p-8 overflow-y-auto bg-white font-sans text-slate-800 print:p-0 print:m-0" id="disposal-print-area">
          {/* Letterhead */}
          <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
            <div className="text-sm font-extrabold tracking-wider text-slate-900 uppercase">T.C. GEBZE BELEDİYESİ</div>
            <div className="text-xs font-semibold text-slate-600 uppercase mt-0.5">
              MALİ HİZMETLER MÜDÜRLÜĞÜ — TAŞINIR KAYIT VE KONTROL BİRİMİ
            </div>
            <div className="text-base font-black text-slate-900 mt-2 tracking-wide uppercase">
              KAYITTAN DÜŞME TEKLİF VE ONAY TUTANAĞI ({report?.requestTypeLabel || approvalRequest.requestTypeLabel})
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Taslak Şablon — İlgili mevzuat uyarınca Taşınır Kayıt ve Kontrol Yetkilisi onayına tabidir
            </div>
          </div>

          {/* Metadata */}
          <div className="grid grid-cols-2 gap-4 text-xs mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:bg-white print:border-slate-400">
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">Tutanak / Talep No:</strong> <span className="font-mono font-bold text-slate-900">{report?.reportNumber || approvalRequest.requestNumber}</span></div>
              <div className="mb-1.5"><strong className="text-slate-700">Talep Tarihi:</strong> {approvalRequest.requestedAt ? new Date(approvalRequest.requestedAt).toLocaleDateString('tr-TR') : '-'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Talep Eden Yetkili:</strong> {approvalRequest.requesterName}</div>
              <div><strong className="text-slate-700">İşlem Durumu:</strong> <span className="font-semibold text-blue-900">{approvalRequest.statusLabel}</span></div>
            </div>
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">İlgili Harcama Birimi:</strong> {report?.departmentName || approvalRequest.departmentName || 'Belirtilmedi'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Kayıttan Düşme Nedeni:</strong> {approvalRequest.requestTypeLabel}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Onaylayan Yetkili:</strong> {approvalRequest.approverName || 'Henüz Onaylanmadı'}</div>
              <div><strong className="text-slate-700">Karar Tarihi:</strong> {approvalRequest.decidedAt ? new Date(approvalRequest.decidedAt).toLocaleDateString('tr-TR') : '-'}</div>
            </div>
          </div>

          {/* Asset & Financial Details Table */}
          <table className="w-full text-left text-xs border-collapse border border-slate-300 mb-6">
            <thead>
              <tr className="bg-slate-100 print:bg-slate-200">
                <th className="border border-slate-300 px-3 py-2 w-28">Hesap Kodu</th>
                <th className="border border-slate-300 px-3 py-2 w-32">Demirbaş Kodu</th>
                <th className="border border-slate-300 px-3 py-2">Taşınır Tanımı</th>
                <th className="border border-slate-300 px-3 py-2 text-right w-24">Kayıt Tutarı</th>
                <th className="border border-slate-300 px-3 py-2 text-right w-24">Birikmiş Amort.</th>
                <th className="border border-slate-300 px-3 py-2 text-right w-24">Net Defter Değeri</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3 py-3 font-mono font-semibold text-slate-700">
                  {report?.accountCode || '255.02.01.01'}
                </td>
                <td className="border border-slate-300 px-3 py-3 font-mono font-bold text-slate-900">
                  {report?.assetCode || approvalRequest.targetCode}
                </td>
                <td className="border border-slate-300 px-3 py-3">
                  <div className="font-semibold text-slate-900">{report?.assetName || approvalRequest.targetName}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Barkod: {report?.barcode || '-'} | Seri No: {report?.serialNumber || '-'} | Marka: {report?.brand || '-'}
                  </div>
                </td>
                <td className="border border-slate-300 px-3 py-3 text-right font-mono text-slate-800">{formattedCost}</td>
                <td className="border border-slate-300 px-3 py-3 text-right font-mono text-slate-800">{formattedDepr}</td>
                <td className="border border-slate-300 px-3 py-3 text-right font-mono font-bold text-slate-900">{formattedNet}</td>
              </tr>
            </tbody>
          </table>

          {/* Justification Box */}
          <div className="p-4 mb-6 bg-slate-50 border border-slate-200 rounded-xl text-xs print:bg-white print:border-slate-300">
            <div className="font-bold text-slate-900 mb-1">Gerekçe ve Komisyon Değerlendirmesi:</div>
            <p className="text-slate-700 leading-relaxed">{approvalRequest.justification}</p>
            {approvalRequest.rejectionReason && (
              <div className="mt-2 text-rose-700">
                <strong>Red Gerekçesi:</strong> {approvalRequest.rejectionReason}
              </div>
            )}
          </div>

          {/* Mandatory Disclaimer */}
          <div className="p-3 mb-8 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 print:bg-transparent print:border-slate-300">
            <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş taslak tutanaktır. Belge formatı ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
          </div>

          {/* Signatures (Çok Üyeli Komisyon İmza Adımları) */}
          <div className="pt-6 border-t border-slate-300 text-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-3">
              Kayıttan Düşme / Hurda Komisyonu Çok Üyeli İmza Akışı
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-center">
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <div className="font-bold text-slate-900 mb-1">Teklif Eden / Birim</div>
                <div className="text-[11px] text-slate-600 mb-3">{approvalRequest.requesterName}</div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  TALEP OLUŞTURULDU
                </div>
              </div>
              {commissionSteps.length > 0 ? (
                commissionSteps.map((step) => {
                  const isApproved = step.decision === 'ONAYLANDI';
                  const isRejected = step.decision === 'REDDEDILDI';
                  const canSignStep =
                    step.decision === 'BEKLIYOR' &&
                    isPending &&
                    !isRequester &&
                    (user?.role === 'ADMIN' || user?.role === 'DEPT_MANAGER');
                  return (
                    <div
                      key={step.id || step.stepOrder}
                      className={`p-3 rounded-xl border ${
                        isApproved
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : isRejected
                          ? 'border-rose-200 bg-rose-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="font-bold text-slate-900 mb-0.5">
                        {step.stepOrder}. {step.signerTitle || step.memberRole}
                      </div>
                      <div className="text-[11px] text-slate-500 mb-2">
                        {step.signerName || 'Atama / İmza Bekliyor'}
                      </div>
                      <div className="mb-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isApproved
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : isRejected
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isApproved && <CheckCircle2 className="w-3 h-3" />}
                          {isRejected && <XCircle className="w-3 h-3" />}
                          {step.decision}
                        </span>
                      </div>
                      {step.signedAt && (
                        <div className="text-[10px] text-slate-400 font-mono truncate" title={step.signatureHash || ''}>
                          {step.signedAt}
                        </div>
                      )}
                      {canSignStep && (
                        <div className="mt-2 flex items-center justify-center gap-1.5 print:hidden">
                          <button
                            type="button"
                            disabled={signCommissionMutation.isPending}
                            onClick={() =>
                              signCommissionMutation.mutate({ stepOrder: step.stepOrder, approve: true })
                            }
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold transition-colors"
                          >
                            İmzala
                          </button>
                          <button
                            type="button"
                            disabled={signCommissionMutation.isPending}
                            onClick={() =>
                              signCommissionMutation.mutate({
                                stepOrder: step.stepOrder,
                                approve: false,
                                notes: 'Komisyon üyesi tarafından şerh/ret verildi.',
                              })
                            }
                            className="px-2 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold transition-colors"
                          >
                            Reddet
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <>
                  <div>
                    <div className="font-bold text-slate-900 mb-1">Taşınır Kayıt Yetkilisi</div>
                    <div className="text-[11px] text-slate-500 mb-12">Mali Hizmetler</div>
                    <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 mb-1">Teknik Üye / Kontrol</div>
                    <div className="text-[11px] text-slate-500 mb-12">İç Denetim / Teknik</div>
                    <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 mb-1">Komisyon Başkanı (Harcama Yetkilisi)</div>
                    <div className="text-[11px] text-slate-500 mb-12">{approvalRequest.approverName || 'Harcama Yetkilisi'}</div>
                    <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">Tasdik / Kaşe</div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
