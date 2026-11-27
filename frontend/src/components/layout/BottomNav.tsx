import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Package, Handshake, ShieldAlert, Menu } from 'lucide-react';
import { PATHS } from '../../router/paths';

interface BottomNavProps {
  onOpenMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onOpenMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    {
      name: 'Ana Ekran',
      path: PATHS.DASHBOARD,
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      name: 'Varlıklar',
      path: PATHS.ASSETS,
      icon: <Package className="w-5 h-5" />,
    },
    {
      name: 'Zimmet',
      path: PATHS.ASSIGNMENTS,
      icon: <Handshake className="w-5 h-5" />,
    },
    {
      name: 'Onaylar',
      path: PATHS.APPROVALS,
      icon: <ShieldAlert className="w-5 h-5" />,
    },
  ];

  return (
    <nav
      aria-label="Mobil Hızlı Menü"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 flex items-center justify-around px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom,0px))] select-none shadow-lg"
    >
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`flex-1 flex flex-col items-center justify-center py-1.5 px-1 min-h-[48px] rounded-lg transition-colors ${
              isActive
                ? 'text-teal-600 dark:text-teal-400 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 active:scale-95'
            }`}
          >
            <div className={`p-0.5 rounded-md ${isActive ? 'bg-teal-50 dark:bg-teal-950/60' : ''}`}>
              {item.icon}
            </div>
            <span className="text-[10px] tracking-tight mt-0.5 leading-none">{item.name}</span>
          </button>
        );
      })}

      {/* Menü Açma Butonu */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex-1 flex flex-col items-center justify-center py-1.5 px-1 min-h-[48px] rounded-lg text-slate-600 dark:text-slate-300 hover:text-teal-600 active:scale-95 transition-colors"
      >
        <div className="p-0.5 rounded-md">
          <Menu className="w-5 h-5" />
        </div>
        <span className="text-[10px] tracking-tight mt-0.5 leading-none font-medium">Tüm Menü</span>
      </button>
    </nav>
  );
};
