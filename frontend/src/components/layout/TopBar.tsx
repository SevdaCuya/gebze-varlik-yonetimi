import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Menu,
  LogOut,
  Sun,
  Moon,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Car,
  Building,
  ExternalLink,
  Search,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { PATHS } from '../../router/paths';

interface TopBarProps {
  onToggleSidebar: () => void;
  onOpenCommandPalette: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  title: string;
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

export const TopBar: React.FC<TopBarProps> = ({
  onToggleSidebar,
  onOpenCommandPalette,
  isDark,
  onToggleTheme,
  title,
}) => {
  const { user, logout, canWrite } = useAuth();
  const navigate = useNavigate();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: notifications } = useQuery<NotificationResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok)
        return {
          totalCount: 0,
          pendingApprovals: 0,
          expiringWarranties: 0,
          vehicleInspections: 0,
          leaseRenewals: 0,
          items: [],
        };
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

  return (
    <header className="bg-white dark:bg-[#0f172a] border-b border-slate-200/90 dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-2.5 shrink-0 z-30 select-none pt-[env(safe-area-inset-top,0px)] min-h-[calc(3.25rem+env(safe-area-inset-top,0px))] transition-all">
      {/* Sol: Mobil Menü & Aktif Ekran Breadcrumb */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 -ml-1 text-slate-700 dark:text-slate-200 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center active:scale-95 touch-manipulation"
          aria-label="Menüyü aç/kapat"
          title="Menüyü Aç"
        >
          <Menu className="w-5 h-5 text-slate-800 dark:text-slate-100" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
            {title}
          </h1>
        </div>
      </div>

      {/* Orta: Global Komut Paleti & Hızlı Arama Çubuğu (Ctrl+K) */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="hidden md:flex items-center justify-between gap-3 w-full max-w-md px-3 py-1.5 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400 transition-colors cursor-text"
        title="Global Komut Paleti ve Canlı Varlık Arama (Ctrl+K)"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">Modül, varlık kodu, seri no veya komut ara...</span>
        </span>
        <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded shadow-2xs shrink-0">
          Ctrl+K
        </kbd>
      </button>

      {/* Sağ: Hızlı Ekle, Mobil Arama, Bildirimler, Tema, Kullanıcı */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Mobil Komut Paleti Butonu */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="md:hidden p-1.5 text-slate-600 hover:text-teal-700 hover:bg-slate-100 rounded-lg transition-colors"
          title="Ara (Ctrl+K)"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Hızlı Varlık Ekle */}
        {canWrite && (
          <button
            type="button"
            onClick={() => navigate(`${PATHS.ASSETS}?new=1`)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-2xs transition-colors"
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
            onClick={() => setIsNotifOpen((prev) => !prev)}
            className="relative p-1.5 text-slate-600 dark:text-slate-300 hover:text-teal-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Kurumsal Bildirim ve Uyarılar"
            aria-label="Bildirimler"
          >
            <Bell className="w-4 h-4" />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-[14px] px-0.5 items-center justify-center rounded-full bg-rose-600 text-white text-[9px] font-extrabold">
                {totalCount > 9 ? '9+' : totalCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-1.5 w-80 sm:w-96 bg-white dark:bg-[#111c33] rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50 animate-modal-enter text-left">
              <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-teal-600" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">Kurumsal Bildirimler</h3>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                  {totalCount} Aktif
                </span>
              </div>

              <div className="grid grid-cols-4 border-b border-slate-100 dark:border-slate-800 text-center bg-slate-50/50 py-1.5 text-[10px]">
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-amber-600 block">{notifications?.pendingApprovals || 0}</span>
                  <span className="text-slate-400">Onay</span>
                </div>
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-blue-600 block">{notifications?.expiringWarranties || 0}</span>
                  <span className="text-slate-400">Garanti</span>
                </div>
                <div className="border-r border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-indigo-600 block">{notifications?.vehicleInspections || 0}</span>
                  <span className="text-slate-400">Muayene</span>
                </div>
                <div>
                  <span className="font-bold text-teal-600 block">{notifications?.leaseRenewals || 0}</span>
                  <span className="text-slate-400">Kira</span>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {!notifications || notifications.items.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs flex flex-col items-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-1.5" />
                    Tüm kurumsal süreçler güncel.
                  </div>
                ) : (
                  notifications.items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setIsNotifOpen(false);
                        navigate(item.targetUrl);
                      }}
                      className="p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors flex items-start gap-2.5 text-xs"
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
                        <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">{item.message}</p>
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-300 shrink-0 self-center" />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tema Değiştir */}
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

        {/* Kullanıcı Avatar & Çıkış */}
        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
          <div
            className="w-7 h-7 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0"
            title={`${user?.fullName || 'Kullanıcı'} (${user?.role || 'VIEWER'})`}
          >
            {initials}
          </div>
          <button
            type="button"
            onClick={logout}
            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
            title="Güvenli Çıkış"
            aria-label="Güvenli Çıkış"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
