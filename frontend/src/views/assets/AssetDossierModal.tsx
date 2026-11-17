import React from 'react';
import { X, Printer, FileCheck2, ShieldCheck, Wrench, Handshake, CheckCircle2, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { assetService } from '../../services/assetService';

interface AssetDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetId: number | null;
}

export const AssetDossierModal: React.FC<AssetDossierModalProps> = ({
  isOpen,
  onClose,
  assetId,
}) => {
  const { data: dossier } = useQuery({
    queryKey: ['asset-dossier', assetId],
    queryFn: () => (assetId ? assetService.getAssetDossier(assetId) : Promise.reject('No asset id')),
    enabled: isOpen && !!assetId,
  });

  if (!isOpen || !assetId) return null;

  const handlePrint = () => {
    window.print();
  };

  const asset = dossier?.asset;
  const formattedValue = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    asset?.estimatedValue || 0
  );
  const formattedNet = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    dossier?.depreciation?.netBookValue || 0
  );
  const formattedDepr = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(
    dossier?.depreciation?.accumulatedDepreciation || 0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header - Not printed */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Varlık Tam Yaşam Döngüsü Dosyası (Sayıştay / İç Denetim Paketi)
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
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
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
        <div className="p-8 overflow-y-auto bg-white font-sans text-slate-800 print:p-0 print:m-0" id="asset-dossier-print-area">
          {/* Official Letterhead */}
          <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
            <div className="text-sm font-extrabold tracking-wider text-slate-900 uppercase">T.C. GEBZE BELEDİYESİ</div>
            <div className="text-xs font-semibold text-slate-600 uppercase mt-0.5">
              MALİ HİZMETLER MÜDÜRLÜĞÜ — TAŞINIR KAYIT VE İÇ DENETİM BİRİMİ
            </div>
            <div className="text-base font-black text-slate-900 mt-2 tracking-wide uppercase">
              VARLIK TAM YAŞAM DÖNGÜSÜ VE DENETİM DOSYASI
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              5018 Sayılı Kamu Malî Yönetimi ve Kontrol Kanunu ile Taşınır Mal Yönetmeliği Kapsamında Düzenlenmiştir
            </div>
          </div>

          {/* Section 1: Asset Core Details */}
          <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:bg-white print:border-slate-400 text-xs">
            <div className="text-xs font-bold text-slate-900 uppercase mb-3 tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              1. Taşınır Malzeme ve Sicil Kimlik Bilgileri
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><strong className="text-slate-600">Demirbaş Kodu:</strong> <span className="font-mono font-bold text-slate-900">{asset?.code}</span></div>
              <div><strong className="text-slate-600">Barkod No:</strong> <span className="font-mono">{asset?.barcode || '-'}</span></div>
              <div><strong className="text-slate-600">Seri Numarası:</strong> <span className="font-mono">{asset?.serialNumber || '-'}</span></div>
              <div className="col-span-2"><strong className="text-slate-600">Taşınır Adı:</strong> <span className="font-medium text-slate-900">{asset?.name}</span></div>
              <div><strong className="text-slate-600">Kategori:</strong> {asset?.categoryName}</div>
              <div><strong className="text-slate-600">Harcama Birimi:</strong> {asset?.departmentName}</div>
              <div><strong className="text-slate-600">Mevcut Konum:</strong> {asset?.location || '-'}</div>
              <div><strong className="text-slate-600">Yaşam Döngüsü:</strong> <span className="font-semibold text-emerald-800">{asset?.lifecycleStatus}</span></div>
            </div>
          </div>

          {/* Section 2: Amortization & Financial Status */}
          <div className="mb-6 grid grid-cols-4 gap-3 text-center text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-slate-300">
              <div className="text-slate-500 text-[11px]">İlk Kayıt Değeri</div>
              <div className="text-sm font-bold text-slate-900 mt-1 font-mono">{formattedValue}</div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-slate-300">
              <div className="text-slate-500 text-[11px]">Faydalı Ömür / Oran</div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {dossier?.depreciation?.usefulLifeYears || 5} Yıl (%{dossier?.depreciation?.annualRatePercent || 20})
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-slate-300">
              <div className="text-slate-500 text-[11px]">Birikmiş Amortisman</div>
              <div className="text-sm font-bold text-slate-900 mt-1 font-mono">{formattedDepr}</div>
            </div>
            <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl print:border-slate-300">
              <div className="text-blue-700 text-[11px]">Net Defter Değeri</div>
              <div className="text-sm font-black text-blue-950 mt-1 font-mono">{formattedNet}</div>
            </div>
          </div>

          {/* Section 3: Assignment History */}
          <div className="mb-6">
            <h3 className="text-xs font-bold text-slate-900 mb-2 uppercase tracking-wider flex items-center gap-1.5">
              <Handshake className="w-3.5 h-3.5 text-indigo-600" />
              2. Zimmet Geçmişi ve Kullanım Kronolojisi ({dossier?.assignments?.length || 0})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 print:bg-slate-200">
                  <th className="border border-slate-300 px-2.5 py-1.5 w-10 text-center">S.No</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-40">Personel Adı Soyadı</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24">Teslim Tarihi</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24">İade Tarihi</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-20 text-center">Durum</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Zimmet / İade Notu</th>
                </tr>
              </thead>
              <tbody>
                {(dossier?.assignments || []).map((a, idx) => (
                  <tr key={a.id || idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono text-[11px]">{idx + 1}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{a.personnelName}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{a.startDate ? new Date(a.startDate).toLocaleDateString('tr-TR') : '-'}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{a.endDate ? new Date(a.endDate).toLocaleDateString('tr-TR') : 'Aktif'}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${a.status === 'AKTIF' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">{a.returnNote || a.note || '-'}</td>
                  </tr>
                ))}
                {(!dossier?.assignments || dossier.assignments.length === 0) && (
                  <tr>
                    <td colSpan={6} className="border border-slate-300 p-2 text-center text-slate-400">
                      Geçmiş zimmet kaydı bulunmamaktadır.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Section 4: Maintenance History */}
          <div className="mb-6">
            <h3 className="text-xs font-bold text-slate-900 mb-2 uppercase tracking-wider flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-amber-600" />
              3. Bakım, Onarım ve Teknik Müdahale Kayıtları ({dossier?.maintenances?.length || 0})
            </h3>
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 print:bg-slate-200">
                  <th className="border border-slate-300 px-2.5 py-1.5 w-10 text-center">S.No</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-28">Müdahale Türü</th>
                  <th className="border border-slate-300 px-2.5 py-1.5">Açıklama / İş Emri</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24">Tarih</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 w-24 text-right">Maliyet</th>
                </tr>
              </thead>
              <tbody>
                {(dossier?.maintenances || []).map((m, idx) => (
                  <tr key={m.id || idx}>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono text-[11px]">{idx + 1}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{m.maintenanceType}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-slate-700">{m.description}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5">{m.startDate ? new Date(m.startDate).toLocaleDateString('tr-TR') : '-'}</td>
                    <td className="border border-slate-300 px-2.5 py-1.5 text-right font-mono font-semibold">
                      {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(m.cost || 0)}
                    </td>
                  </tr>
                ))}
                {(!dossier?.maintenances || dossier.maintenances.length === 0) && (
                  <tr>
                    <td colSpan={5} className="border border-slate-300 p-2 text-center text-slate-400">
                      Geçmiş bakım veya arıza kaydı bulunmamaktadır.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Section 5: Data Quality Checklist */}
          <div className="mb-6 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs print:bg-white print:border-slate-300">
            <div className="font-bold text-slate-900 mb-2 uppercase tracking-wider">
              4. Veri Kalitesi ve Sayıştay Denetim Uygunluk Kontrol Listesi
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                {dossier?.dataQualityChecklist?.hasSerialNumber ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Fabrika Seri Numarası: {dossier?.dataQualityChecklist?.hasSerialNumber ? 'Mevcut' : 'Eksik'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {dossier?.dataQualityChecklist?.hasBarcode ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Fiziksel Barkod / QR: {dossier?.dataQualityChecklist?.hasBarcode ? 'Mevcut' : 'Eksik'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {dossier?.dataQualityChecklist?.hasBrandModel ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Marka ve Model Tanımı: {dossier?.dataQualityChecklist?.hasBrandModel ? 'Mevcut' : 'Eksik'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {dossier?.dataQualityChecklist?.hasLocation ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Yerleşke ve Oda Tanımı: {dossier?.dataQualityChecklist?.hasLocation ? 'Mevcut' : 'Eksik'}</span>
              </div>
            </div>
          </div>

          {/* Mandatory Disclaimer */}
          <div className="p-3 mb-8 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 print:bg-transparent print:border-slate-300">
            <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş varlık dosya özeti taslağıdır. Belge formatı ve hesap kayıtları Taşınır Kayıt Yetkilisi onayına tabidir.
          </div>

          {/* Official Verification Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-300 text-center text-xs">
            <div>
              <div className="font-bold text-slate-900 mb-1">Taşınır Kayıt Yetkilisi</div>
              <div className="text-[11px] text-slate-500 mb-12">Mali Hizmetler Müdürlüğü</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
            </div>
            <div>
              <div className="font-bold text-slate-900 mb-1">Taşınır Kontrol Yetkilisi / İç Denetçi</div>
              <div className="text-[11px] text-slate-500 mb-12">Gebze Belediyesi Teftiş Kurulu</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tasdik</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
