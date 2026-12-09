import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Menu,
  LogOut,
  Sun,
  Moon,
  Monitor,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Car,
  Building,
  ExternalLink,
  Search,
  Plus,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  Shield,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTheme, type ThemePreference } from '../../context/ThemeContext';
import { PATHS } from '../../router/paths';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  title: string;
  breadcrumbs?: BreadcrumbItem[];
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: string;
  targetUrl: string;
  createdAt: string;
}

interface NotificationResponse {
  totalCount: number;
  pendingApprovals: number;
  expiringWarranties: number;
  vehicleInspections: number;
  leaseRenewals: number;
  items: NotificationItem[];
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Sistem Yöneticisi',
  DEPT_MANAGER: 'Müdürlük Yöneticisi',
  STAFF: 'Saha Personeli',
  AUDITOR: 'İç Denetçi',
  VIEWER: 'Kurum İzleyicisi',
};

export const TopBar: React.FC<TopBarProps> = ({
  onToggleSidebar,
  onOpenCommandPalette,
  onOpenShortcuts,
  isDark,
  onToggleTheme,
  title,
  breadcrumbs,
}) => {
  const { user, logout, canWrite } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNotifOpen(false);
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const { data: notifications } = useQuery<NotificationResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) {
        return {
          totalCount: 0,
          pendingApprovals: 0,
          expiringWarranties: 0,
          vehicleInspections: 0,
          leaseRenewals: 0,
          items: [],
        };
      }
      return res.json();
    },
    refetchInterval: 30000,
  });

  const totalCount = notifications?.totalCount || 0;
  const initials = (user?.fullName || 'K')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const trail: BreadcrumbItem[] =
    breadcrumbs && breadcrumbs.length > 0 ? breadcrumbs : [{ label: title }];

  const themeOptions: Array<{ id: ThemePreference; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Açık', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'dark', label: 'Koyu', icon: <Moon className="w-3.5 h-3.5" /> },
    { id: 'system', label: 'Sistem', icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="bg-surface border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 z-30 select-none pt-[env(safe-area-inset-top,0px)] min-h-[calc(3.25rem+env(safe-area-inset-top,0px))] transition-colors duration-150">
      {/* Sol: Mobil Menü & Dinamik Breadcrumb */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 -ml-1 text-slate-700 dark:text-slate-200 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center active:scale-95 touch-manipulation"
          aria-label="Menüyü aç/kapat"
          title="Menüyü Aç"
        >
          <Menu className="w-5 h-5 text-slate-800 dark:text-slate-100" />
        </button>

        <nav aria-label="Sayfa Yolu" className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
          {trail.map((crumb, idx) => {
            const isLast = idx === trail.length - 1;
            return (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" aria-hidden="true" />
                )}
                {crumb.path && !isLast ? (
                  <button
                    type="button"
                    onClick={() => navigate(crumb.path!)}
                    className="hidden sm:inline-flex items-center text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors truncate"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 tracking-tight truncate"
                    aria-current={isLast ? 'page' : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Orta: Global Komut Paleti & Hızlı Arama Çubuğu (Ctrl+K) */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="hidden md:flex items-center justify-between gap-3 w-full max-w-sm lg:max-w-md px-3.5 py-1.5 rounded-full bg-subtle hover:bg-slate-200/70 dark:hover:bg-slate-700/70 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-300 transition-colors cursor-text"
        title="Global Komut Paleti, Canlı Varlık ve Personel Arama (Ctrl+K)"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 shrink-0" />
          <span className="truncate">Ara… varlık, personel veya modül</span>
        </span>
        <span className="flex items-center gap-0.5 shrink-0">
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-medium bg-surface text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded">
            Ctrl
          </kbd>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-medium bg-surface text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded">
            K
          </kbd>
        </span>
      </button>

      {/* Sağ: Hızlı Ekle, Arama, Bildirimler, Kısayollar, Tema, Kullanıcı Menüsü & Çıkış */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Mobil Komut Paleti Butonu */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="md:hidden p-1.5 text-slate-600 dark:text-slate-300 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          title="Ara (Ctrl+K)"
          aria-label="Global arama"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Hızlı Varlık Ekle */}
        {canWrite && (
          <button
            type="button"
            onClick={() => navigate(`${PATHS.ASSETS}?new=1`)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-2xs transition-colors"
            title="Hızlı Yeni Varlık / Demirbaş Tanımla"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Yeni Varlık</span>
          </button>
        )}

        {/* Bildirimler */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setIsUserMenuOpen(false);
              setIsNotifOpen((prev) => !prev);
            }}
            aria-expanded={isNotifOpen}
            aria-haspopup="true"
            className="relative p-1.5 text-slate-600 dark:text-slate-300 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Kurumsal Bildirim ve Uyarılar"
            aria-label="Bildirimler"
          >
            <Bell className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-[14px] px-0.5 items-center justify-center rounded-full bg-rose-600 text-white text-[9px] font-extrabold tabular-nums">
                {totalCount > 9 ? '9+' : totalCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-surface rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50 animate-modal-enter text-left">
              <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-teal-600" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">Kurumsal Bildirimler</h3>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 tabular-nums">
                  {totalCount} Aktif
                </span>
              </div>

              <div className="grid grid-cols-4 border-b border-slate-100 dark:border-slate-800 text-center bg-slate-50/50 dark:bg-slate-900/30 py-1.5 text-[10px] tabular-nums">
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-amber-600 block">{notifications?.pendingApprovals || 0}</span>
                  <span className="text-slate-500 dark:text-slate-400">Onay</span>
                </div>
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-blue-600 block">{notifications?.expiringWarranties || 0}</span>
                  <span className="text-slate-500 dark:text-slate-400">Garanti</span>
                </div>
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-indigo-600 block">{notifications?.vehicleInspections || 0}</span>
                  <span className="text-slate-500 dark:text-slate-400">Muayene</span>
                </div>
                <div>
                  <span className="font-bold text-teal-600 block">{notifications?.leaseRenewals || 0}</span>
                  <span className="text-slate-500 dark:text-slate-400">Kira</span>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {!notifications || notifications.items.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs flex flex-col items-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-1.5" />
                    Tüm kurumsal süreçler güncel.
                  </div>
                ) : (
                  notifications.items.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        setIsNotifOpen(false);
                        navigate(item.targetUrl);
                      }}
                      className="w-full text-left p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start gap-2.5 text-xs"
                    >
                      <div
                        className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                          item.severity === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-700'
                            : item.severity === 'WARNING'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {item.type === 'APPROVAL' && <Clock className="w-3.5 h-3.5" />}
                        {item.type === 'WARRANTY' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {item.type === 'INSPECTION' && <Car className="w-3.5 h-3.5" />}
                        {item.type === 'LEASE' && <Building className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
                        <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 line-clamp-2">{item.message}</p>
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0 self-center" />
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Klavye Kısayolları (?) */}
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Klavye Kısayolları (?)"
          aria-label="Klavye kısayollarını göster"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Hızlı Tema Değiştir */}
        <button
          type="button"
          id="btn-theme-toggle"
          onClick={onToggleTheme}
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
          aria-label="Temayı değiştir"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Kullanıcı Profil Menüsü & Güvenli Çıkış */}
        <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-800" ref={userMenuRef}>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsNotifOpen(false);
                setIsUserMenuOpen((prev) => !prev);
              }}
              aria-expanded={isUserMenuOpen}
              aria-haspopup="menu"
              aria-label="Kullanıcı menüsü"
              className="flex items-center gap-1.5 px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-navy-900 dark:bg-teal-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="hidden lg:flex flex-col text-left leading-tight max-w-[130px]">
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {user?.fullName || 'Kullanıcı'}
                </span>
                <span className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate">
                  {ROLE_LABELS[user?.role || ''] || user?.role || 'VIEWER'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden lg:block" />
            </button>

            {isUserMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-64 bg-surface rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50 animate-modal-enter text-left"
              >
                <div className="p-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {user?.fullName || 'Kullanıcı'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    @{user?.username} {user?.email ? `• ${user.email}` : user?.departmentId ? `• Birim #${user.departmentId}` : ''}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 text-[10px] font-bold">
                    <Shield className="w-3 h-3" />
                    <span>{user?.role || 'VIEWER'}</span>
                  </div>
                </div>

                {/* Tema Tercihi */}
                <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                    Görünüm Teması
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg">
                    {themeOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={`flex items-center justify-center gap-1 py-1 px-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                          theme === opt.id
                            ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5 text-xs">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onOpenShortcuts();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                      Klavye Kısayolları
                    </span>
                    <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                      ?
                    </kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Güvenli Çıkış</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={logout}
            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors inline-flex items-center gap-1"
            title="Güvenli Çıkış"
            aria-label="Güvenli Çıkış"
          >
            <LogOut className="w-4 h-4" />
            <span className="sr-only">Çıkış</span>
          </button>
        </div>
      </div>
    </header>
  );
};
