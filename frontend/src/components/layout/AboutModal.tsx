import React from 'react';
import { ShieldCheck, Keyboard, Layers } from 'lucide-react';
import { Modal } from '../common/Modal';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  onOpenShortcuts,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="GEBZE-EKYS Hakkında"
      subtitle="T.C. Gebze Belediyesi Kurumsal Varlık ve Taşınır Yönetim Sistemi"
      maxWidth="md"
    >
      <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3 p-3 rounded-lg bg-subtle border border-slate-200 dark:border-slate-700">
          <div className="w-10 h-10 rounded-lg bg-brand-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
            GB
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              GEBZE-EKYS Masaüstü Kabuğu
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Sürüm v3.0 • Sabit Çoklu Sekmeli Çalışma Alanı
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                Kurumsal Güvenlik & Çevrimdışı Hazırlık
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Harici CDN olmadan tamamen yerel varlıklarla çalışır; CSP default-src &apos;self&apos; ve değişmez denetim izi ile korunur.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                OMİS / Taşınır Mal Yönetmeliği Uyumu
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Örnek-1, Örnek-2, Örnek-7, Örnek-8 ve Örnek-14 defter çıktıları ile Dört Göz onay akışını destekler.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShortcuts();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-subtle text-slate-700 dark:text-slate-200 font-medium transition-colors"
          >
            <Keyboard className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Klavye Kısayolları (?)
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-brand-900 hover:bg-brand-800 text-white font-semibold transition-colors"
          >
            Tamam
          </button>
        </div>
      </div>
    </Modal>
  );
};
