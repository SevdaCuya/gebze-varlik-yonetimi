import React from 'react';
import { Modal } from '../common/Modal';
import { Keyboard, Search, Navigation, Command, Layers } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  description: string;
}

const SHORTCUT_GROUPS: Array<{
  title: string;
  icon: React.ReactNode;
  items: ShortcutRow[];
}> = [
  {
    title: 'Uygulama & Panel Kontrolleri',
    icon: <Command className="w-3.5 h-3.5 text-teal-600" />,
    items: [
      { keys: ['Ctrl', 'K'], description: 'Global komut paletini ve canlı aramayı aç' },
      { keys: ['Ctrl', 'B'], description: 'Sol gezinme menüsünü daralt / genişlet' },
      { keys: ['Ctrl', '\\'], description: 'Sağ önizleme panelini (Ana/Detay) aç / kapat' },
      { keys: ['Ctrl', 'N'], description: 'Yeni varlık tanımlama penceresini aç' },
      { keys: ['F5'], description: 'Aktif verileri sayfa yenilemeden güncelle' },
      { keys: ['?'], description: 'Klavye kısayolları penceresini aç' },
      { keys: ['Esc'], description: 'Açık menü, diyalog veya bağlam menüsünü kapat' },
    ],
  },
  {
    title: 'Çoklu Sekme Yönetimi',
    icon: <Layers className="w-3.5 h-3.5 text-indigo-600" />,
    items: [
      { keys: ['Ctrl', '1..9'], description: 'Sıradaki açık sekmeye geç' },
      { keys: ['Ctrl', 'Tab'], description: 'Sonraki / önceki sekmeye (Shift) geç' },
      { keys: ['Ctrl', 'W'], description: 'Aktif sekmeyi kapat (kirli form korumalı)' },
    ],
  },
  {
    title: 'Tablo, Seçim & Form Akışı',
    icon: <Search className="w-3.5 h-3.5 text-emerald-600" />,
    items: [
      { keys: ['/', 'Ctrl+F'], description: 'Liste arama alanına veya komut paletine odaklan' },
      { keys: ['↑', '↓'], description: 'Tablo satırları arasında gezin ve önizle' },
      { keys: ['Space'], description: 'Odaklı satırın çoklu seçimini değiştir' },
      { keys: ['Ctrl / Shift', 'Tık'], description: 'Çoklu seçim ekle / aralık seç' },
      { keys: ['Ctrl', 'A'], description: 'Odaklı tablodaki tüm satırları seç' },
      { keys: ['Enter'], description: 'Seçili kaydın detayını aç' },
      { keys: ['F2'], description: 'Seçili kaydı düzenle' },
      { keys: ['Del'], description: 'Seçili kaydı arşivle / sil (onaylı)' },
      { keys: ['Ctrl', 'S'], description: 'Açık formdaki değişiklikleri kaydet' },
    ],
  },
  {
    title: 'Hızlı Modül Gezinmesi (G + Tuş)',
    icon: <Navigation className="w-3.5 h-3.5 text-blue-600" />,
    items: [
      { keys: ['G', 'D'], description: 'Ana Ekran (Yönetici Panosu)' },
      { keys: ['G', 'A'], description: 'Varlık Envanteri' },
      { keys: ['G', 'P'], description: 'Personel Yönetimi' },
      { keys: ['G', 'Z'], description: 'Zimmet İşlemleri' },
      { keys: ['G', 'R'], description: 'Raporlama ve Amortisman' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Klavye Kısayolları"
      subtitle="Masaüstü verimliliği için hızlı gezinme ve komut tuşları"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4">
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/40 overflow-hidden"
            >
              <div className="px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                {group.icon}
                <span>{group.title}</span>
              </div>
              <div className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                {group.items.map((item) => (
                  <div
                    key={item.description}
                    className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-slate-700 dark:text-slate-300">{item.description}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={`${k}-${idx}`}>
                          {idx > 0 && (
                            <span className="text-[10px] text-slate-400 font-semibold">+</span>
                          )}
                          <kbd className="min-w-[24px] text-center px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded shadow-2xs">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-teal-600" />
            Metin giriş alanları dışındayken <kbd className="px-1 py-0.5 font-mono border rounded bg-slate-100 dark:bg-slate-800">?</kbd> tuşuna basarak açabilirsiniz.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </Modal>
  );
};
