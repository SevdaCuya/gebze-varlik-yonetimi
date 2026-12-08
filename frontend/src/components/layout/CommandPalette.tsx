import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Network,
  Building2,
  Building,
  Landmark,
  Users,
  Package,
  Tags,
  Handshake,
  Wrench,
  History,
  Store,
  Truck,
  ShoppingCart,
  ClipboardCheck,
  ShieldAlert,
  QrCode,
  FolderArchive,
  BarChart3,
  ShieldCheck,
  UserCog,
  Settings,
  Plus,
  Moon,
  Sun,
  Monitor,
  PanelLeft,
  LogOut,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  X,
  Cpu,
  MapPin,
  UserCheck,
  HelpCircle,
} from 'lucide-react';
import { PATHS } from '../../router/paths';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { assetService } from '../../services/assetService';
import { personnelService } from '../../services/personnelService';
import type { Role } from '../../types/auth';
import type { Asset } from '../../types/asset';
import type { Personnel } from '../../types/personnel';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onToggleSidebarCollapse: () => void;
  onToggleTheme: () => void;
  onOpenShortcuts: () => void;
  isDark: boolean;
}

interface CommandItem {
  id: string;
  group: 'Varlıklar (Canlı Arama)' | 'Personel (Canlı Arama)' | 'Hızlı İşlemler' | 'Modüller & Ekranlar';
  label: string;
  subLabel?: string;
  badge?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
  keywords?: string;
}

interface ModuleDef {
  name: string;
  path: string;
  icon: React.ReactNode;
  keywords: string;
  allowedRoles?: Role[];
  forbiddenRoles?: Role[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onToggleSidebarCollapse,
  onToggleTheme,
  onOpenShortcuts,
  isDark,
}) => {
  const navigate = useNavigate();
  const { user, logout, canWrite } = useAuth();
  const { theme, setTheme } = useTheme();
  const role = user?.role || 'VIEWER';

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [assetResults, setAssetResults] = useState<Asset[]>([]);
  const [personnelResults, setPersonnelResults] = useState<Personnel[]>([]);
  const [isSearchingAssets, setIsSearchingAssets] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setAssetResults([]);
      setPersonnelResults([]);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  // Debounced live asset & personnel search when query >= 2 chars (uses backend Turkish NLS search)
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setAssetResults([]);
      setPersonnelResults([]);
      setIsSearchingAssets(false);
      return;
    }

    let cancelled = false;
    setIsSearchingAssets(true);
    const timer = setTimeout(async () => {
      try {
        const [assetsRes, persRes] = await Promise.all([
          assetService.getAll({ q: trimmed, size: 5 }).catch(() => ({ items: [] as Asset[] })),
          personnelService.getAll({ q: trimmed, size: 5 }).catch(() => ({ items: [] as Personnel[] })),
        ]);
        if (!cancelled) {
          setAssetResults(assetsRes.items || []);
          setPersonnelResults(persRes.items || []);
        }
      } catch {
        if (!cancelled) {
          setAssetResults([]);
          setPersonnelResults([]);
        }
      } finally {
        if (!cancelled) setIsSearchingAssets(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  const modules: ModuleDef[] = useMemo(
    () => [
      { name: 'Ana Ekran & Dashboard', path: PATHS.DASHBOARD, icon: <LayoutDashboard className="w-4 h-4" />, keywords: 'özet kpi grafik ana sayfa' },
      { name: 'Demirbaş & Varlık Envanteri', path: PATHS.ASSETS, icon: <Package className="w-4 h-4" />, keywords: 'laptop bilgisayar cihaz demirbaş envanter ram ssd' },
      { name: 'OMİS E-Taşınır & Resmi Defterler', path: PATHS.OMIS, icon: <ClipboardCheck className="w-4 h-4" />, keywords: 'omis örnek 1 2 7 8 14 istek devir oda kapı listesi yönetim hesabı defter', forbiddenRoles: ['STAFF'] },
      { name: 'Zimmet İşlemleri & Fişler', path: PATHS.ASSIGNMENTS, icon: <Handshake className="w-4 h-4" />, keywords: 'teslim personel zimmet fiş senet' },
      { name: 'Personel Yönetimi', path: PATHS.PERSONNEL, icon: <Users className="w-4 h-4" />, keywords: 'çalışan memur işçi sicil' },
      { name: 'Bakım & Onarım İş Emirleri', path: PATHS.MAINTENANCES, icon: <Wrench className="w-4 h-4" />, keywords: 'servis arıza tamir yükseltme upgrade', forbiddenRoles: ['STAFF'] },
      { name: 'Hareketler & Konum Transferi', path: PATHS.MOVEMENTS, icon: <History className="w-4 h-4" />, keywords: 'transfer taşıma geçmiş hareket' },
      { name: 'Kurumsal & Fiziksel Ağaç', path: PATHS.TREE, icon: <Network className="w-4 h-4" />, keywords: 'hiyerarşi ağaç yerleşke', forbiddenRoles: ['STAFF'] },
      { name: 'Binalar, Katlar & Odalar', path: PATHS.LOCATIONS, icon: <Building2 className="w-4 h-4" />, keywords: 'lokasyon bina kat oda şantiye' },
      { name: 'Taşınmaz Yönetimi (Tapu/2886)', path: PATHS.REAL_ESTATES, icon: <Building className="w-4 h-4" />, keywords: 'arsa tapu kira taşınmaz parsel' },
      { name: 'CBS Harita, Altyapı & Alo 153 / CİMER', path: PATHS.CBS_URBAN, icon: <MapPin className="w-4 h-4" />, keywords: 'cbs harita aydınlatma park bahçe kent mobilyası yol kanalizasyon alo 153 cimer vatandaş arıza', forbiddenRoles: ['STAFF'] },
      { name: 'Kurumsal Müdürlükler', path: PATHS.DEPARTMENTS, icon: <Landmark className="w-4 h-4" />, keywords: 'birim müdürlük şeflik' },
      { name: 'Varlık Kategorileri', path: PATHS.CATEGORIES, icon: <Tags className="w-4 h-4" />, keywords: 'kategori sınıf grup' },
      { name: 'Depo & Stok Yönetimi', path: PATHS.STOCK, icon: <Store className="w-4 h-4" />, keywords: 'ambar stok sarf malzeme', forbiddenRoles: ['STAFF'] },
      { name: 'Araç & Filo Yönetimi', path: PATHS.FLEET, icon: <Truck className="w-4 h-4" />, keywords: 'plaka araç kamyon iş makinesi muayene', forbiddenRoles: ['STAFF'] },
      { name: 'Satın Alma & Tedarik', path: PATHS.PROCUREMENT, icon: <ShoppingCart className="w-4 h-4" />, keywords: 'ihale dmo sipariş fatura', forbiddenRoles: ['STAFF'] },
      { name: 'Fiziksel Sayım & Kontrol', path: PATHS.COUNTING, icon: <ClipboardCheck className="w-4 h-4" />, keywords: 'sayım barkod okuma mutabakat', forbiddenRoles: ['STAFF'] },
      { name: 'Dört Göz Onayları', path: PATHS.APPROVALS, icon: <ShieldAlert className="w-4 h-4" />, keywords: 'onay hurda hek düşüm terkin' },
      { name: 'QR Kod & Etiket Yönetimi', path: PATHS.QRCODES, icon: <QrCode className="w-4 h-4" />, keywords: 'barkod etiket yazdırma qr' },
      { name: 'Belge & Evrak Arşivi', path: PATHS.DOCUMENTS, icon: <FolderArchive className="w-4 h-4" />, keywords: 'evrak pdf fatura tutanak', forbiddenRoles: ['STAFF'] },
      { name: 'Raporlama & Amortisman Analizi', path: PATHS.REPORTS, icon: <BarChart3 className="w-4 h-4" />, keywords: 'rapor amortisman sayıştay excel', forbiddenRoles: ['STAFF'] },
      { name: 'Sistem Denetim Günlüğü', path: PATHS.AUDIT, icon: <ShieldCheck className="w-4 h-4" />, keywords: 'audit log güvenlik iz', allowedRoles: ['ADMIN', 'AUDITOR'] },
      { name: 'Kullanıcılar & Hesap Güvenliği', path: PATHS.USERS, icon: <UserCog className="w-4 h-4" />, keywords: 'kullanıcı yetki şifre rol', allowedRoles: ['ADMIN'] },
      { name: 'Sistem Ayarları', path: PATHS.SETTINGS, icon: <Settings className="w-4 h-4" />, keywords: 'ayar konfigürasyon webhook', allowedRoles: ['ADMIN', 'AUDITOR'] },
    ],
    []
  );

  const items: CommandItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [];

    // 1. Live matched assets
    assetResults.forEach((a) => {
      list.push({
        id: `asset-${a.id}`,
        group: 'Varlıklar (Canlı Arama)',
        label: `${a.code} — ${a.name}`,
        subLabel: `${a.category || 'Demirbaş'} • ${a.assignee || 'Depoda'} • ${a.departmentName || a.unit || ''}`,
        badge: a.lifecycleStatus || a.status,
        icon: <Cpu className="w-4 h-4 text-indigo-600" />,
        action: () => {
          navigate(`${PATHS.ASSETS}?q=${encodeURIComponent(a.code)}&openAssetId=${a.id}`);
          onClose();
        },
      });
    });

    // 1.5 Live matched personnel
    personnelResults.forEach((p) => {
      list.push({
        id: `pers-${p.id}`,
        group: 'Personel (Canlı Arama)',
        label: p.fullName,
        subLabel: `${p.title || 'Personel'} • ${p.departmentName || '-'}`,
        badge: p.registrationNumber,
        icon: <UserCheck className="w-4 h-4 text-teal-600" />,
        action: () => {
          navigate(`${PATHS.PERSONNEL}?q=${encodeURIComponent(p.fullName)}`);
          onClose();
        },
      });
    });

    // 2. Quick Actions
    const quickActions: CommandItem[] = [
      ...(canWrite
        ? [
            {
              id: 'act-new-asset',
              group: 'Hızlı İşlemler' as const,
              label: 'Yeni Varlık / Demirbaş Tanımla',
              subLabel: 'Varlık ekleme formunu ve bileşen şablonlarını aç',
              icon: <Plus className="w-4 h-4 text-teal-600" />,
              keywords: 'yeni ekle laptop bilgisayar demirbaş oluştur',
              action: () => {
                navigate(`${PATHS.ASSETS}?new=1`);
                onClose();
              },
            },
          ]
        : []),
      {
        id: 'act-shortcuts',
        group: 'Hızlı İşlemler',
        label: 'Klavye Kısayollarını Göster',
        subLabel: 'Hızlı gezinme (G+D, G+A) ve komut tuşları listesi',
        icon: <HelpCircle className="w-4 h-4 text-blue-600" />,
        shortcut: '?',
        keywords: 'klavye kısayol yardım tuş',
        action: () => {
          onClose();
          onOpenShortcuts();
        },
      },
      {
        id: 'act-toggle-sidebar',
        group: 'Hızlı İşlemler',
        label: 'Sol Menüyü Daralt / Genişlet',
        subLabel: 'Çalışma alanını genişletmek için ikon moduna geç',
        icon: <PanelLeft className="w-4 h-4 text-slate-600" />,
        shortcut: 'Ctrl+B',
        keywords: 'sidebar menü daralt genişlet',
        action: () => {
          onToggleSidebarCollapse();
          onClose();
        },
      },
      {
        id: 'act-toggle-theme',
        group: 'Hızlı İşlemler',
        label: isDark ? 'Açık Temaya Geç (Light Mode)' : 'Koyu Temaya Geç (Dark Mode)',
        subLabel: 'Uygulama renk temasını anında değiştir',
        icon: isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-600" />,
        keywords: 'tema dark light koyu açık renk',
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
      ...(theme !== 'system'
        ? [
            {
              id: 'act-system-theme',
              group: 'Hızlı İşlemler' as const,
              label: 'Tema: İşletim Sistemi Tercihini İzle',
              subLabel: 'Açık/Koyu temayı sistem ayarına göre otomatik ayarla',
              icon: <Monitor className="w-4 h-4 text-teal-600" />,
              keywords: 'sistem tema otomatik dark light',
              action: () => {
                setTheme('system');
                onClose();
              },
            },
          ]
        : []),
      {
        id: 'act-logout',
        group: 'Hızlı İşlemler',
        label: 'Oturumu Güvenli Kapat',
        subLabel: `${user?.fullName || 'Aktif Kullanıcı'} oturumundan çık`,
        icon: <LogOut className="w-4 h-4 text-rose-600" />,
        keywords: 'çıkış logout kapat',
        action: () => {
          onClose();
          logout();
        },
      },
    ];

    quickActions.forEach((act) => {
      if (!q || act.label.toLowerCase().includes(q) || (act.keywords && act.keywords.includes(q))) {
        list.push(act);
      }
    });

    // 3. Modules
    modules
      .filter((m) => {
        if (m.allowedRoles && !m.allowedRoles.includes(role)) return false;
        if (m.forbiddenRoles && m.forbiddenRoles.includes(role)) return false;
        if (!q) return true;
        return m.name.toLowerCase().includes(q) || m.keywords.toLowerCase().includes(q);
      })
      .forEach((m) => {
        list.push({
          id: `mod-${m.path}`,
          group: 'Modüller & Ekranlar',
          label: m.name,
          subLabel: m.path,
          icon: m.icon,
          action: () => {
            navigate(m.path);
            onClose();
          },
        });
      });

    return list;
  }, [
    query,
    assetResults,
    personnelResults,
    modules,
    role,
    canWrite,
    isDark,
    theme,
    user,
    navigate,
    onClose,
    onToggleSidebarCollapse,
    onToggleTheme,
    onOpenShortcuts,
    setTheme,
    logout,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        items[selectedIndex].action();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items, selectedIndex, onClose]);

  if (!isOpen) return null;

  // Group items preserving flat index
  const grouped: Array<{ group: string; entries: Array<{ item: CommandItem; flatIdx: number }> }> = [];
  items.forEach((item, idx) => {
    let g = grouped.find((x) => x.group === item.group);
    if (!g) {
      g = { group: item.group, entries: [] };
      grouped.push(g);
    }
    g.entries.push({ item, flatIdx: idx });
  });

  return createPortal(
    <div className="fixed inset-0 z-[10050] flex items-start justify-center pt-[10vh] px-4">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Komut Paleti"
        className="relative w-full max-w-2xl bg-white dark:bg-[#111c33] rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[72vh] animate-modal-enter z-10"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-teal-600 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Modül ara, varlık kodu/seri no, personel adı veya komut yaz..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none border-none"
          />
          {isSearchingAssets && (
            <span className="text-[11px] text-teal-600 font-medium animate-pulse">Aranıyor...</span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Komut paletini kapat"
            className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto flex-1 py-2 px-2 space-y-3">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {isSearchingAssets
                ? `"${query}" için kurumsal varlık envanteri taranıyor...`
                : `"${query}" ile eşleşen modül, komut veya varlık bulunamadı.`}
            </div>
          ) : (
            grouped.map((g) => (
              <div key={g.group}>
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {g.group}
                </div>
                <div className="space-y-0.5 mt-0.5">
                  {g.entries.map(({ item, flatIdx }) => {
                    const isSelected = flatIdx === selectedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(flatIdx)}
                        onClick={item.action}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                          isSelected
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={isSelected ? 'text-white' : 'text-slate-500'}>
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{item.label}</div>
                            {item.subLabel && (
                              <div
                                className={`text-[11px] truncate ${
                                  isSelected ? 'text-teal-100' : 'text-slate-400'
                                }`}
                              >
                                {item.subLabel}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                          {item.shortcut && (
                            <kbd
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                isSelected
                                  ? 'bg-teal-700 border-teal-400 text-white'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                              }`}
                            >
                              {item.shortcut}
                            </kbd>
                          )}
                          {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-teal-100" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ArrowUp className="w-3 h-3" />
              <ArrowDown className="w-3 h-3" /> Gezin
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> Aç
            </span>
            <span>ESC Kapat</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">GEBZE-EKYS Komut Motoru</span>
        </div>
      </div>
    </div>,
    document.body
  );
};
