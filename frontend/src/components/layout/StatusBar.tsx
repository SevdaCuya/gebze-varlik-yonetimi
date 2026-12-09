import React, { useEffect, useState } from 'react';
import {
  Database,
  Shield,
  Command,
  PanelLeft,
  Clock,
  WifiOff,
  SlidersHorizontal,
  Sun,
  Moon,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';
import { useTheme } from '../../context/ThemeContext';
import { formatNumber } from '../common/formatters';
import type { WorkspaceDensity } from '../../context/workspaceContextShared';

interface StatusBarProps {
  openTabsCount: number;
  onOpenCommandPalette: () => void;
  onToggleSidebar: () => void;
}

const DENSITY_ORDER: WorkspaceDensity[] = ['compact', 'normal', 'comfortable'];
const DENSITY_LABELS: Record<WorkspaceDensity, string> = {
  compact: 'Sıkı',
  normal: 'Normal',
  comfortable: 'Rahat',
};

export const StatusBar: React.FC<StatusBarProps> = ({
  openTabsCount,
  onOpenCommandPalette,
  onToggleSidebar,
}) => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const {
    density,
    setDensity,
    tableStats,
    backgroundTask,
    lastSyncedAt,
  } = useWorkspace();

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [apiHealthy, setApiHealthy] = useState<boolean>(true);
  const [nowStr, setNowStr] = useState(() =>
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const checkHealth = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/actuator/health', { credentials: 'include' });
        setApiHealthy(res.ok || res.status === 401 || res.status === 403);
      } catch {
        setApiHealthy(true); // Mock veya izole ağda sahte kırmızı uyarı verme
      }
    };

    const clockTimer = window.setInterval(() => {
      setNowStr(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    }, 30_000);
    const healthTimer = window.setInterval(() => {
      void checkHealth();
    }, 60_000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.clearInterval(clockTimer);
      window.clearInterval(healthTimer);
    };
  }, []);

  const cycleDensity = () => {
    const idx = DENSITY_ORDER.indexOf(density);
    const next = DENSITY_ORDER[(idx + 1) % DENSITY_ORDER.length];
    setDensity(next);
  };

  const syncTimeStr = lastSyncedAt.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <footer
      aria-label="Uygulama durum çubuğu"
      className="h-[26px] bg-navy-950 text-slate-300 border-t border-navy-800 px-3 flex items-center justify-between gap-3 text-[11px] shrink-0 select-none z-20"
    >
      {/* Sol: Bağlantı, API Sağlığı, Kullanıcı / Rol / Birim */}
      <div className="flex items-center gap-2.5 min-w-0">
        {isOnline ? (
          <div
            className={`flex items-center gap-1.5 font-medium shrink-0 ${
              apiHealthy ? 'text-emerald-400' : 'text-amber-400'
            }`}
            title={apiHealthy ? 'Sunucu bağlantısı sağlıklı' : 'API yanıtı gecikiyor'}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiHealthy ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <Database className="w-3 h-3" />
            <span className="hidden sm:inline">Oracle 23ai</span>
            <span className="text-slate-400 hidden xl:inline">
              {apiHealthy ? 'Çevrimiçi' : 'Yavaş'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-amber-300 font-semibold shrink-0">
            <WifiOff className="w-3 h-3" />
            <span>Çevrimdışı</span>
          </div>
        )}

        <span className="text-navy-700">|</span>

        <div className="flex items-center gap-1 text-slate-300 truncate">
          <Shield className="w-3 h-3 text-teal-400 shrink-0" />
          <span className="font-semibold text-white truncate">{user?.fullName || 'Kullanıcı'}</span>
          <span className="text-slate-400 font-mono text-[10px] hidden sm:inline">
            ({user?.role || 'VIEWER'})
          </span>
          {user?.departmentId != null && (
            <span className="text-slate-400 font-mono text-[10px] hidden 2xl:inline">
              • Birim #{user.departmentId}
            </span>
          )}
        </div>

        <span className="text-navy-700 hidden lg:inline">|</span>

        <span className="text-slate-400 hidden lg:inline tabular-nums shrink-0">
          {openTabsCount} sekme
        </span>
      </div>

      {/* Orta: Seçili Öğe Sayısı, Kayıt Özeti ve Arka Plan Görevi İlerleme Göstergesi */}
      <div className="hidden md:flex items-center gap-2.5 min-w-0">
        {tableStats && (
          <div className="flex items-center gap-2 tabular-nums text-[10.5px]">
            {tableStats.selectedCount > 0 && (
              <span
                data-testid="statusbar-selected-count"
                className="px-1.5 py-0 rounded bg-teal-600/30 border border-teal-500/50 text-teal-200 font-semibold"
              >
                {formatNumber(tableStats.selectedCount)} seçili
              </span>
            )}
            {typeof tableStats.total === 'number' && (
              <span className="text-slate-300">
                {formatNumber(tableStats.loaded ?? 0)} / {formatNumber(tableStats.total)} kayıt
              </span>
            )}
          </div>
        )}

        {backgroundTask && (
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-navy-900 border border-teal-700/60 text-teal-200 text-[10px]">
            <RefreshCw className="w-2.5 h-2.5 animate-spin text-teal-400" />
            <span className="truncate max-w-[160px]">{backgroundTask.label}</span>
            <span className="w-14 h-1 bg-navy-700 rounded-full overflow-hidden">
              <span
                className="block h-full bg-teal-400 transition-all duration-150"
                style={{ width: `${backgroundTask.progress ?? 65}%` }}
              />
            </span>
          </div>
        )}
      </div>

      {/* Sağ: Son Eşitleme, Yoğunluk, Tema, Kısayollar ve Sürüm */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className="hidden xl:inline text-slate-400 font-mono text-[10px] tabular-nums"
          title="Son veri eşitleme zamanı"
        >
          Eşitleme {syncTimeStr}
        </span>

        <button
          type="button"
          onClick={cycleDensity}
          data-testid="statusbar-density-toggle"
          className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-navy-900/70 hover:bg-navy-800 border border-navy-800 text-slate-200 transition-colors"
          title="Masaüstü tablo/yazı yoğunluğunu değiştir (Sıkı / Normal / Rahat)"
        >
          <SlidersHorizontal className="w-2.5 h-2.5 text-teal-400" />
          <span className="text-[10.5px] font-medium">{DENSITY_LABELS[density]}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="hidden sm:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
          title={isDark ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
          aria-label="Durum çubuğundan tema değiştir"
        >
          {isDark ? <Sun className="w-3 h-3 text-amber-400" /> : <Moon className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden md:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
          title="Global Komut Paletini Aç"
        >
          <Command className="w-3 h-3 text-teal-400" />
          <kbd className="px-1 py-0 bg-navy-800 border border-navy-700 rounded text-[9px] font-mono text-slate-200">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden lg:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
          title="Sol Menüyü Daralt/Genişlet"
        >
          <PanelLeft className="w-3 h-3 text-slate-400" />
          <kbd className="px-1 py-0 bg-navy-800 border border-navy-700 rounded text-[9px] font-mono text-slate-200">
            Ctrl+B
          </kbd>
        </button>

        <div className="flex items-center gap-1 text-slate-300 font-mono tabular-nums text-[10.5px]">
          <Clock className="w-3 h-3 text-slate-400" />
          <span>{nowStr}</span>
        </div>

        <span className="hidden 2xl:inline text-[10px] text-slate-400 font-mono">
          v3.0
        </span>
      </div>
    </footer>
  );
};
