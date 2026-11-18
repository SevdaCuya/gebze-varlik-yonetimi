import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Menu,
  LogOut,
  Database,
  Sun,
  Moon,
  Shield,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Car,
  Building,
  ExternalLink,
  Globe,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../i18n/LanguageContext';

interface TopBarProps {
  onToggleSidebar: () => void;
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

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Sistem Yöneticisi',
  DEPT_MANAGER: 'Birim Müdürü',
  STAFF: 'Saha Personeli',
  AUDITOR: 'İç Denetçi',
  VIEWER: 'Kurum İzleyici',
};

export const TopBar: React.FC<TopBarProps> = ({ onToggleSidebar, title }) => {
  const { user, logout } = useAuth();
  const { language, toggleLanguage, t } = useTranslation();
  const navigate = useNavigate();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('gebze_ekys_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('gebze_ekys_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('gebze_ekys_theme', 'light');
    }
  }, [isDark]);

  // Click outside to close notification menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Notifications Query (Polls every 30s)
  const { data: notifications } = useQuery<NotificationResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) return { totalCount: 0, pendingApprovals: 0, expiringWarranties: 0, vehicleInspections: 0, leaseRenewals: 0, items: [] };
      return res.json();
    },
    refetchInterval: 30000,
  });

  const roleCode = user?.role || 'VIEWER';
  const roleLabel = ROLE_LABELS[roleCode] || roleCode;
  const totalCount = notifications?.totalCount || 0;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs transition-colors">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3">
        {/* Sol Alan: Hamburger & Başlık */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg lg:hidden transition-colors"
            aria-label="Menüyü aç/kapat"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-sm">
            <span className="font-bold text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md text-xs hidden sm:inline">
              GEBZE EKYS
            </span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <h2 className="text-base font-bold text-slate-800 tracking-tight">{title}</h2>
          </div>
        </div>

        {/* Sağ Alan: Bildirimler, Tema, Durum, Kullanıcı & Çıkış */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Bildirim Zili */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setIsNotifOpen((prev) => !prev)}
              className="relative p-2 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-xl border border-slate-200 bg-slate-50 transition-colors"
              title="Kurumsal Bildirim ve Uyarılar"
              aria-label="Bildirimler"
            >
              <Bell className="w-4 h-4" />
              {totalCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-extrabold shadow-sm animate-pulse">
                  {totalCount > 9 ? '9+' : totalCount}
                </span>
              )}
            </button>

            {/* Bildirim Paneli Açılır Menü */}
            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-page-enter text-left">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-teal-600" />
                    <h3 className="text-sm font-bold text-slate-900">Kurumsal Bildirimler</h3>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                    {totalCount} Aktif Uyarı
                  </span>
                </div>

                {/* Özet Çubukları */}
                <div className="grid grid-cols-4 border-b border-slate-100 text-center bg-slate-50/50 py-2 text-[10px]">
                  <div className="border-r border-slate-100">
                    <span className="font-bold text-amber-600 block">{notifications?.pendingApprovals || 0}</span>
                    <span className="text-slate-400">Onay</span>
                  </div>
                  <div className="border-r border-slate-100">
                    <span className="font-bold text-blue-600 block">{notifications?.expiringWarranties || 0}</span>
                    <span className="text-slate-400">Garanti</span>
                  </div>
                  <div className="border-r border-slate-100">
                    <span className="font-bold text-indigo-600 block">{notifications?.vehicleInspections || 0}</span>
                    <span className="text-slate-400">Muayene</span>
                  </div>
                  <div>
                    <span className="font-bold text-teal-600 block">{notifications?.leaseRenewals || 0}</span>
                    <span className="text-slate-400">Kira</span>
                  </div>
                </div>

                {/* Bildirim Listesi */}
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {(!notifications || notifications.items.length === 0) ? (
                    <div className="p-6 text-center text-slate-400 text-xs flex flex-col items-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                      Tüm kurumsal süreçler güncel, bekleyen acil uyarı yok.
                    </div>
                  ) : (
                    notifications.items.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          setIsNotifOpen(false);
                          navigate(item.targetUrl);
                        }}
                        className="p-3 hover:bg-slate-50 cursor-pointer transition-colors flex items-start gap-3 text-xs"
                      >
                        <div
                          className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                            item.severity === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-700'
                              : item.severity === 'WARNING'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {item.type === 'APPROVAL' && <Clock className="w-4 h-4" />}
                          {item.type === 'WARRANTY' && <AlertTriangle className="w-4 h-4" />}
                          {item.type === 'INSPECTION' && <Car className="w-4 h-4" />}
                          {item.type === 'LEASE' && <Building className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800 truncate">{item.title}</p>
                          <p className="text-slate-500 text-[11px] mt-0.5 line-clamp-2">{item.message}</p>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-300 shrink-0 self-center" />
                      </div>
                    ))
                  )}
                </div>

                <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
                  <span className="text-[11px] text-slate-400 font-medium">
                    SMTP gerektirmeyen yerel bildirim motoru (30 sn senkronize)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Dil Değiştirici (TR / EN) */}
          <button
            type="button"
            id="btn-lang-toggle"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors shadow-2xs"
            title={language === 'tr' ? 'Switch to English' : 'Türkçeye Geç'}
            aria-label={t('a11y.switchLanguage')}
          >
            <Globe className="w-3.5 h-3.5 text-teal-600" />
            <span className="font-mono text-[11px]">{language.toUpperCase()}</span>
          </button>

          <button
            type="button"
            id="btn-theme-toggle"
            onClick={() => setIsDark((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
            title={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
            aria-label="Temayı değiştir"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden xl:inline">Açık</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" />
                <span className="hidden xl:inline">Koyu</span>
              </>
            )}
          </button>

          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-teal-50 border border-teal-200 rounded-full text-xs font-semibold text-teal-800">
            <Database className="w-3.5 h-3.5 text-teal-600" />
            <span>Oracle 23ai</span>
          </div>

          <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-bold text-slate-800 leading-tight">
                {user?.fullName || 'Kullanıcı'}
              </div>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                <span
                  title={roleLabel}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-slate-100 text-slate-700 border border-slate-300"
                >
                  <Shield className="w-2.5 h-2.5 text-teal-600" />
                  {roleCode}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 rounded-xl transition-all shadow-2xs"
              title="Güvenli Çıkış"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
