import React, { useEffect, useState } from 'react';
import { Database, Shield, Command, PanelLeft, Clock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

interface StatusBarProps {
  openTabsCount: number;
  onOpenCommandPalette: () => void;
  onToggleSidebar: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  openTabsCount,
  onOpenCommandPalette,
  onToggleSidebar,
}) => {
  const { user } = useAuth();
  const [nowStr, setNowStr] = useState(() =>
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setNowStr(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <footer className="h-[26px] bg-navy-950 text-slate-300 border-t border-navy-800 px-3 flex items-center justify-between text-[11px] shrink-0 select-none z-20">
      {/* Sol Durum Göstergeleri */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <Database className="w-3 h-3" />
          <span className="hidden sm:inline">Oracle 23ai</span>
          <span className="text-slate-400 hidden md:inline">Bağlı</span>
        </div>

        <span className="text-navy-700">|</span>

        <div className="flex items-center gap-1 text-slate-300 truncate">
          <Shield className="w-3 h-3 text-teal-400 shrink-0" />
          <span className="font-semibold text-white truncate">{user?.fullName || 'Kullanıcı'}</span>
          <span className="text-slate-400 font-mono text-[10px] hidden sm:inline">({user?.role || 'VIEWER'})</span>
        </div>

        <span className="text-navy-700 hidden md:inline">|</span>

        <span className="text-slate-400 hidden md:inline tabular-nums">
          {openTabsCount} açık sekme
        </span>
      </div>

      {/* Sağ Kısayollar ve Saat */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="hidden sm:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
          title="Global Komut Paletini Aç"
        >
          <Command className="w-3 h-3 text-teal-400" />
          <span>Komut Paleti</span>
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

        <span className="text-navy-700">|</span>

        <div className="flex items-center gap-1 text-slate-300 font-mono tabular-nums text-[10.5px]">
          <Clock className="w-3 h-3 text-slate-400" />
          <span>{nowStr}</span>
        </div>

        <span className="hidden xl:inline text-[10px] text-slate-400 font-mono">
          GEBZE-EKYS
        </span>
      </div>
    </footer>
  );
};
