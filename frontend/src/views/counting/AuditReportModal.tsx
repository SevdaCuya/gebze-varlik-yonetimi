import React from 'react';
import { X, Printer, Download, ClipboardCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { enterpriseService } from '../../services/enterpriseService';

interface AuditReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditId: number | null;
}

export const AuditReportModal: React.FC<AuditReportModalProps> = ({
  isOpen,
  onClose,
  auditId,
}) => {
  const { data: report } = useQuery({
    queryKey: ['audit-full-report', auditId],
    queryFn: () => (auditId ? enterpriseService.getAuditReport(auditId) : Promise.reject('No id')),
    enabled: isOpen && !!auditId,
  });

  if (!isOpen || !auditId) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    if (!report) return;
    const rows = [
      ['Sayim Kodu', report.auditCode],
      ['Sayim Basligi', report.title],
      ['Durum', report.statusLabel],
      ['Toplam Beklenen', String(report.totalExpected)],
      ['Toplam Sayilan', String(report.totalScanned)],
      ['Eslesen', String(report.totalMatched)],
      ['Noksan', String(report.totalMissing)],
      ['Fazla', String(report.totalExcess)],
      [],
      ['TUR', 'DEMIRBAS KODU', 'VARLIK ADI', 'KONUM', 'OKUTMA KAYNAGI', 'OKUTAN', 'TARIH'],
      ...(report.scans || []).map((s) => [
        'SAYILAN',
        s.assetCode,
        s.assetName,
        s.scannedLocation,
        s.scanSource,
        s.scannedBy,
        s.scannedAt,
      ]),
      ...(report.missingAssets || []).map((m) => [
        'NOKSAN',
        m.assetCode,
        m.assetName,
        m.expectedLocation,
        '-',
        m.assignedPersonnel || '-',
        '-',
      ]),
    ];

    const csvContent =
      '\uFEFF' + rows.map((r) => r.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Sayim_Cetveli_${report.auditCode}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header - Not printed */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Taşınır Sayım Tutanağı ve Sayım Döküm Cetveli
              </h2>
              <p className="text-xs text-slate-500">
                Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              Excel (CSV)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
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

        {/* Printable Body */}
        <div className="p-8 overflow-y-auto bg-white font-sans text-slate-800 print:p-0 print:m-0" id="audit-print-area">
          {/* Official Letterhead */}
          <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
            <div className="text-sm font-extrabold tracking-wider text-slate-900 uppercase">T.C. GEBZE BELEDİYESİ</div>
            <div className="text-xs font-semibold text-slate-600 uppercase mt-0.5">
              MALİ HİZMETLER MÜDÜRLÜĞÜ — TAŞINIR SAYIM VE DENETİM KOMİSYONU
            </div>
            <div className="text-base font-black text-slate-900 mt-2 tracking-wide uppercase">
              TAŞINIR SAYIM TUTANAĞI VE SAYIM DÖKÜM CETVELİ
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Taslak Sayım Şablonu — Sayım Kurulu ve Taşınır Kayıt Yetkilisi Onayına Tabidir
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:bg-white print:border-slate-400">
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">Sayım Kodu:</strong> <span className="font-mono font-bold text-slate-900">{report?.auditCode || '-'}</span></div>
              <div className="mb-1.5"><strong className="text-slate-700">Sayım Başlığı:</strong> {report?.title || '-'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Komisyon Başkanı:</strong> {report?.leadAuditor || '-'}</div>
              <div><strong className="text-slate-700">Sayım Durumu:</strong> <span className="font-semibold text-emerald-800">{report?.statusLabel || '-'}</span></div>
            </div>
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">Harcama Birimi:</strong> {report?.departmentName || 'Tüm Kurum / Genel Sayım'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Kapsam / Oda:</strong> {report?.roomNumber ? `${report.roomNumber} - ${report.roomName || ''}` : 'Tüm Yerleşkeler'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Başlangıç Tarihi:</strong> {report?.startedAt ? new Date(report.startedAt).toLocaleDateString('tr-TR') : '-'}</div>
              <div><strong className="text-slate-700">Tamamlanma Tarihi:</strong> {report?.completedAt ? new Date(report.completedAt).toLocaleDateString('tr-TR') : 'Devam Ediyor'}</div>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-5 gap-3 mb-6 text-center text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-slate-300">
              <div className="text-slate-500 text-[11px]">Kayıtlı Varlık</div>
              <div className="text-base font-black text-slate-900 mt-0.5">{report?.totalExpected ?? 0}</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-slate-300">
              <div className="text-slate-500 text-[11px]">Sayılan Varlık</div>
              <div className="text-base font-black text-blue-900 mt-0.5">{report?.totalScanned ?? 0}</div>
            </div>
            <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl print:border-slate-300">
              <div className="text-emerald-700 text-[11px]">Birebir Eşleşen</div>
              <div className="text-base font-black text-emerald-900 mt-0.5">{report?.totalMatched ?? 0}</div>
            </div>
            <div className="p-3 bg-rose-50/50 border border-rose-200 rounded-xl print:border-slate-300">
              <div className="text-rose-700 text-[11px]">Noksan (Eksik)</div>
              <div className="text-base font-black text-rose-900 mt-0.5">{report?.totalMissing ?? 0}</div>
            </div>
            <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl print:border-slate-300">
              <div className="text-amber-700 text-[11px]">Fazla (Kayıtsız)</div>
              <div className="text-base font-black text-amber-900 mt-0.5">{report?.totalExcess ?? 0}</div>
            </div>
          </div>

          {/* Scanned Items Table */}
          <div className="mb-6">
            <h3 className="text-xs font-bold text-slate-900 mb-2 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              1. Sayımı Yapılan ve Doğrulanan Taşınırlar ({report?.scans?.length || 0})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 print:bg-slate-200">
                  <th className="border border-slate-300 px-2.5 py-1.5 w-10 text-center">S.No</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-28">Demirbaş Kodu</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Taşınır Malzeme Adı</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-28">Sayılan Konum</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24 text-center">Yöntem</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24">Okutan</th>
                </tr>
              </thead>
              <tbody>
                {(report?.scans || []).slice(0, 15).map((s, idx) => (
                  <tr key={s.id || idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono text-[11px]">{idx + 1}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-[11px] text-slate-900">{s.assetCode}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{s.assetName}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">{s.scannedLocation}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                      <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded font-mono">{s.scanSource}</span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">{s.scannedBy}</td>
                  </tr>
                ))}
                {(!report?.scans || report.scans.length === 0) && (
                  <tr>
                    <td colSpan={6} className="border border-slate-300 p-3 text-center text-slate-400">
                      Henüz sayım kaydı girilmedi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {report?.scans && report.scans.length > 15 && (
              <div className="text-[11px] text-slate-500 mt-1 italic">
                * Toplam {report.scans.length} kayıttan ilk 15'i yazdırılmaktadır. Tam liste Excel (CSV) dökümünde yer alır.
              </div>
            )}
          </div>

          {/* Discrepancies: Missing Items */}
          {report?.missingAssets && report.missingAssets.length > 0 && (
            <div className="mb-6">
              <h3 className="text-xs font-bold text-rose-800 mb-2 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                2. Noksan Çıkan Taşınırlar (Kayıtta Var, Sahada Yok - {report.missingAssets.length})
              </h3>
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-rose-50/70 print:bg-slate-200">
                    <th className="border border-slate-300 px-2.5 py-1.5 w-10 text-center">S.No</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 w-28">Demirbaş Kodu</th>
                    <th className="border border-slate-300 px-2.5 py-1.5">Taşınır Tanımı</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 w-32">Kayıtlı Konum</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 w-32">Zimmetli Personel</th>
                  </tr>
                </thead>
                <tbody>
                  {report.missingAssets.map((m, idx) => (
                    <tr key={m.assetId || idx}>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono text-[11px]">{idx + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-rose-900">{m.assetCode}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{m.assetName}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">{m.expectedLocation}</td>
                      <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">{m.assignedPersonnel || 'Depoda'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Mandatory Disclaimer */}
          <div className="p-3 mb-8 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 print:bg-transparent print:border-slate-300">
            <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş sayım cetveli taslağıdır. Sayım sonuçları, ambar fazlası ve noksanı Taşınır Kayıt ve Kontrol Yetkilisi onayına tabidir.
          </div>

          {/* 3-Person Counting Committee Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-300 text-center text-xs">
            <div>
              <div className="font-bold text-slate-900 mb-1">Sayım Kurulu Başkanı</div>
              <div className="text-[11px] text-slate-500 mb-12">{report?.leadAuditor || 'Şube Müdürü'}</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
            </div>
            <div>
              <div className="font-bold text-slate-900 mb-1">Üye (Taşınır Kayıt Yetkilisi)</div>
              <div className="text-[11px] text-slate-500 mb-12">Mali Hizmetler Müdürlüğü</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
            </div>
            <div>
              <div className="font-bold text-slate-900 mb-1">Üye (Ambar Görevlisi)</div>
              <div className="text-[11px] text-slate-500 mb-12">Destek Hizmetleri / Birim Memuru</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
