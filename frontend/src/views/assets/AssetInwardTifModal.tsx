import React from 'react';
import { X, Printer, FileText } from 'lucide-react';
import { Asset } from '../../types/asset';

interface AssetInwardTifModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: Asset | null;
}

export const AssetInwardTifModal: React.FC<AssetInwardTifModalProps> = ({
  isOpen,
  onClose,
  asset,
}) => {
  if (!isOpen || !asset) return null;

  const handlePrint = () => {
    window.print();
  };

  const tifNo = `TİF-GİRİŞ-2026-${String(asset.id).padStart(6, '0')}`;
  const currentDate = (asset.acquisitionDate || asset.updatedAt)
    ? new Date(asset.acquisitionDate || asset.updatedAt!).toLocaleDateString('tr-TR')
    : new Date().toLocaleDateString('tr-TR');

  const formattedValue = new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
  }).format(asset.estimatedValue || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header - Not printed */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">Taşınır İşlem Fişi (Giriş) Önizleme</h2>
              <p className="text-xs text-slate-500">
                Taslak şablon; format ve hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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

        {/* Printable Voucher Body */}
        <div className="p-8 overflow-y-auto bg-white font-sans text-slate-800 print:p-0 print:m-0" id="tif-inward-print-area">
          {/* Official Letterhead */}
          <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
            <div className="text-sm font-extrabold tracking-wider text-slate-900 uppercase">T.C. GEBZE BELEDİYESİ</div>
            <div className="text-xs font-semibold text-slate-600 uppercase mt-0.5">
              MALİ HİZMETLER MÜDÜRLÜĞÜ — TAŞINIR KAYIT VE KONTROL BİRİMİ
            </div>
            <div className="text-base font-black text-slate-900 mt-2 tracking-wide uppercase">
              TAŞINIR İŞLEM FİŞİ (TİF) — DEMİRBAŞ GİRİŞ / EDİNİM
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:bg-white print:border-slate-400">
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">Fiş Numarası:</strong> <span className="font-mono font-bold text-emerald-900">{tifNo}</span></div>
              <div className="mb-1.5"><strong className="text-slate-700">Giriş Tarihi:</strong> {currentDate}</div>
              <div><strong className="text-slate-700">Giriş Türü:</strong> Satın Alma / Doğrudan Temin</div>
            </div>
            <div>
              <div className="mb-1.5"><strong className="text-slate-700">Harcama Birimi:</strong> {asset.departmentName || 'Belirtilmedi'}</div>
              <div className="mb-1.5"><strong className="text-slate-700">Yerleşke / Oda:</strong> {asset.location || 'Genel Hizmet Alanı'}</div>
              <div><strong className="text-slate-700">Taşınır Sorumlusu:</strong> Taşınır Kayıt Yetkilisi</div>
            </div>
          </div>

          {/* Table */}
          <table className="w-full text-left text-xs border-collapse border border-slate-300 mb-6">
            <thead>
              <tr className="bg-slate-100 print:bg-slate-200">
                <th className="border border-slate-300 px-3 py-2 text-center w-12">S.No</th>
                <th className="border border-slate-300 px-3 py-2 w-28">Hesap Kodu</th>
                <th className="border border-slate-300 px-3 py-2 w-32">Demirbaş Kodu</th>
                <th className="border border-slate-300 px-3 py-2">Taşınır Malzeme Tanımı</th>
                <th className="border border-slate-300 px-3 py-2 text-center w-20">Miktar</th>
                <th className="border border-slate-300 px-3 py-2 text-right w-28">Giriş Tutarı</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3 py-3 text-center font-mono">1</td>
                <td className="border border-slate-300 px-3 py-3 font-mono font-semibold text-slate-700">255.02.01.01</td>
                <td className="border border-slate-300 px-3 py-3 font-mono font-bold text-slate-900">{asset.code}</td>
                <td className="border border-slate-300 px-3 py-3">
                  <div className="font-medium text-slate-800">{asset.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Barkod: {asset.barcode || 'Yok'} | Seri No: {asset.serialNumber || 'Yok'}
                  </div>
                </td>
                <td className="border border-slate-300 px-3 py-3 text-center font-semibold">1 Adet</td>
                <td className="border border-slate-300 px-3 py-3 text-right font-mono font-bold text-slate-900">
                  {formattedValue}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 print:bg-slate-100 font-bold">
                <td colSpan={5} className="border border-slate-300 px-3 py-2.5 text-right text-slate-700">TOPLAM GİRİŞ TUTARI:</td>
                <td className="border border-slate-300 px-3 py-2.5 text-right font-mono text-emerald-800">{formattedValue}</td>
              </tr>
            </tfoot>
          </table>

          {/* Mandatory Regulatory Disclaimer */}
          <div className="p-3 mb-8 bg-amber-50/70 border border-amber-200 rounded-xl text-[11px] text-amber-900 print:bg-transparent print:border-slate-300">
            <strong>Yasal Uyarı / Şerh:</strong> Taşınır Mal Yönetmeliği uyarınca düzenlenmiş taslak işlem fişidir. Belge formatı ve muhasebe detay hesap kodları Taşınır Kayıt Yetkilisi onayına tabidir.
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-300 text-center text-xs">
            <div>
              <div className="font-bold text-slate-900 mb-1">Teslim Eden</div>
              <div className="text-[11px] text-slate-500 mb-12">Yüklenici / Tedarikçi Yetkilisi</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Kaşe</div>
            </div>
            <div>
              <div className="font-bold text-slate-900 mb-1">Taşınır Kayıt Yetkilisi</div>
              <div className="text-[11px] text-slate-500 mb-12">Mali Hizmetler Müdürlüğü</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">İmza / Tarih</div>
            </div>
            <div>
              <div className="font-bold text-slate-900 mb-1">Harcama Yetkilisi</div>
              <div className="text-[11px] text-slate-500 mb-12">Birim Yöneticisi</div>
              <div className="border-t border-dashed border-slate-400 pt-1 text-[11px] text-slate-400">Onay / İmza</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
