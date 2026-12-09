import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { schedulePrefetch, cancelPrefetch } from '../../utils/prefetch';
import {
  LayoutDashboard,
  Network,
  Building,
  Building2,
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
  QrCode,
  FolderArchive,
  BarChart3,
  ShieldCheck,
  ShieldAlert,
  UserCog,
  Settings,
  MapPin,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { PATHS } from '../../router/paths';
import type { Role } from '../../types/auth';

interface NavItem {
  name: string;
  path: string;
  icon: React.ReactNode;
  allowedRoles?: Role[];
  forbiddenRoles?: Role[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const role = user?.role || 'VIEWER';
  const [collapsedTooltip, setCollapsedTooltip] = useState<{ label: string; top: number } | null>(null);

  const roleLabels: Record<string, string> = {
    ADMIN: 'Sistem Yöneticisi',
    DEPT_MANAGER: 'Müdürlük Yöneticisi',
    STAFF: 'Saha Personeli',
    AUDITOR: 'İç Denetçi',
    VIEWER: 'Kurum İzleyicisi',
  };
  const initials = (user?.fullName || 'K')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const showCollapsedTip = (e: React.SyntheticEvent<HTMLElement>, label: string) => {
    if (!collapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCollapsedTooltip({ label, top: rect.top + rect.height / 2 });
  };

  const hideCollapsedTip = () => {
    setCollapsedTooltip(null);
  };

  const groups: NavGroup[] = [
    {
      label: 'GENEL BAKIŞ',
      items: [
        { name: 'Ana Ekran', path: PATHS.DASHBOARD, icon: <LayoutDashboard className="w-4 h-4" /> },
        {
          name: 'Kurumsal Ağaç',
          path: PATHS.TREE,
          icon: <Network className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
      ],
    },
    {
      label: 'KURUMSAL YAPI',
      items: [
        { name: 'Binalar & Odalar', path: PATHS.LOCATIONS, icon: <Building2 className="w-4 h-4" /> },
        { name: 'Taşınmazlar (2886)', path: PATHS.REAL_ESTATES, icon: <Building className="w-4 h-4" /> },
        {
          name: 'CBS Harita & Alo 153',
          path: PATHS.CBS_URBAN,
          icon: <MapPin className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        { name: 'Müdürlükler', path: PATHS.DEPARTMENTS, icon: <Landmark className="w-4 h-4" /> },
        { name: 'Personel', path: PATHS.PERSONNEL, icon: <Users className="w-4 h-4" /> },
      ],
    },
    {
      label: 'DEMİRBAŞ & VARLIK',
      items: [
        { name: 'Varlık Envanteri', path: PATHS.ASSETS, icon: <Package className="w-4 h-4" /> },
        {
          name: 'OMİS E-Taşınır & Defterler',
          path: PATHS.OMIS,
          icon: <ClipboardCheck className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        { name: 'Kategoriler', path: PATHS.CATEGORIES, icon: <Tags className="w-4 h-4" /> },
        { name: 'Zimmet İşlemleri', path: PATHS.ASSIGNMENTS, icon: <Handshake className="w-4 h-4" /> },
        {
          name: 'Bakım & Onarım',
          path: PATHS.MAINTENANCES,
          icon: <Wrench className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        { name: 'Hareket & Transfer', path: PATHS.MOVEMENTS, icon: <History className="w-4 h-4" /> },
      ],
    },
    {
      label: 'LOJİSTİK & FİLO',
      items: [
        {
          name: 'Depo & Stok',
          path: PATHS.STOCK,
          icon: <Store className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        {
          name: 'Araç & Filo',
          path: PATHS.FLEET,
          icon: <Truck className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        {
          name: 'Satın Alma',
          path: PATHS.PROCUREMENT,
          icon: <ShoppingCart className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
      ],
    },
    {
      label: 'DENETİM & SİSTEM',
      items: [
        {
          name: 'Sayım & Kontrol',
          path: PATHS.COUNTING,
          icon: <ClipboardCheck className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        {
          name: 'Dört Göz Onayları',
          path: PATHS.APPROVALS,
          icon: <ShieldAlert className="w-4 h-4" />,
        },
        { name: 'QR & Etiketler', path: PATHS.QRCODES, icon: <QrCode className="w-4 h-4" /> },
        {
          name: 'Belge Arşivi',
          path: PATHS.DOCUMENTS,
          icon: <FolderArchive className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        {
          name: 'Raporlama',
          path: PATHS.REPORTS,
          icon: <BarChart3 className="w-4 h-4" />,
          forbiddenRoles: ['STAFF'],
        },
        {
          name: 'Denetim Günlüğü',
          path: PATHS.AUDIT,
          icon: <ShieldCheck className="w-4 h-4" />,
          allowedRoles: ['ADMIN', 'AUDITOR'],
        },
        {
          name: 'Kullanıcılar',
          path: PATHS.USERS,
          icon: <UserCog className="w-4 h-4" />,
          allowedRoles: ['ADMIN'],
        },
        {
          name: 'Sistem Ayarları',
          path: PATHS.SETTINGS,
          icon: <Settings className="w-4 h-4" />,
          allowedRoles: ['ADMIN', 'AUDITOR'],
        },
      ],
    },
  ];

  const prefetchRouteData = (path: string) => {
    if (path === PATHS.DASHBOARD) {
      schedulePrefetch(queryClient, ['dashboard'], () =>
        import('../../services/dashboardService').then((m) => m.dashboardService.getSummary())
      );
    } else if (path === PATHS.ASSETS) {
      schedulePrefetch(queryClient, ['assets', 0, 15, '', '', '', '', ''], () =>
        import('../../services/assetService').then((m) =>
          m.assetService.getAll({ page: 0, size: 15 })
        )
      );
    } else if (path === PATHS.PERSONNEL) {
      schedulePrefetch(queryClient, ['personnel', '', 0, 20, '', ''], () =>
        import('../../services/personnelService').then((m) =>
          m.personnelService.getAll({ page: 0, size: 20 })
        )
      );
    } else if (path === PATHS.ASSIGNMENTS) {
      schedulePrefetch(queryClient, ['assignments'], () =>
        import('../../services/assignmentService').then((m) =>
          m.assignmentService.getAll({ size: 100 })
        )
      );
    } else if (path === PATHS.MAINTENANCES) {
      schedulePrefetch(queryClient, ['maintenances'], () =>
        import('../../services/maintenanceService').then((m) =>
          m.maintenanceService.getAll({ size: 100 })
        )
      );
    }
  };

  return (
    <>
      {/* Mobil Karartma Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-[65] lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Uygulama Sol Navigasyon Paneli (Daraltılabilir Rail) */}
      <aside
        className={`fixed inset-y-0 left-0 z-[70] lg:z-20 bg-slate-950 text-slate-300 border-r border-slate-800/80 flex flex-col transition-all duration-150 ease-out lg:static lg:h-full lg:shrink-0 lg:translate-x-0 ${
          isOpen ? 'translate-x-0 w-[280px] max-w-[85vw] shadow-lg' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[56px]' : 'lg:w-[224px]'}`}
      >
        {/* Uygulama Marka Başlığı (Yalnızca mobil çekmecede; desktopta üst başlık çubuğundadır) */}
        <div
          className={`lg:hidden flex items-center border-b border-slate-800/80 bg-slate-950 shrink-0 pt-[env(safe-area-inset-top,0px)] min-h-[calc(3rem+env(safe-area-inset-top,0px))] ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 bg-gradient-to-br from-teal-500 to-teal-700 rounded-lg flex items-center justify-center font-bold text-xs text-white shrink-0">
              GB
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-xs font-bold text-white tracking-wide leading-tight truncate">
                  GEBZE EKYS
                </div>
                <div className="text-[10px] font-medium text-slate-400 leading-tight truncate">
                  Kurumsal Varlık Uygulaması
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center active:scale-95 touch-manipulation"
            aria-label="Menüyü Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigasyon Grupları */}
        <nav className={`flex-1 overflow-y-auto py-2.5 pb-[max(2rem,env(safe-area-inset-bottom,0px))] space-y-3.5 ${collapsed ? 'px-1.5' : 'px-2'}`}>
          {groups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (item.allowedRoles && !item.allowedRoles.includes(role)) return false;
              if (item.forbiddenRoles && item.forbiddenRoles.includes(role)) return false;
              return true;
            });

            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label} className="space-y-0.5">
                {!collapsed ? (
                  <div className="px-2.5 pb-1 text-[10px] font-semibold text-slate-400 tracking-[0.06em] uppercase select-none">
                    {group.label}
                  </div>
                ) : (
                  <div className="mx-2 my-1 border-t border-slate-800/80 first:hidden" />
                )}

                <div className="space-y-0.5">
                  {visibleItems.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => {
                        hideCollapsedTip();
                        onClose();
                      }}
                      onMouseEnter={(e) => {
                        showCollapsedTip(e, item.name);
                        prefetchRouteData(item.path);
                      }}
                      onMouseLeave={() => {
                        hideCollapsedTip();
                        cancelPrefetch();
                      }}
                      onFocus={(e) => showCollapsedTip(e, item.name)}
                      onBlur={hideCollapsedTip}
                      title={collapsed ? item.name : undefined}
                      className={({ isActive }) =>
                        `group relative flex items-center rounded-lg text-[13px] sm:text-[12.5px] font-medium transition-colors duration-100 ${
                          collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2 sm:py-1.5'
                        } ${
                          isActive
                            ? 'bg-white/[0.08] text-white font-semibold'
                            : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-teal-400" aria-hidden="true" />
                          )}
                          <span
                            className={`flex-shrink-0 ${
                              isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-slate-200'
                            }`}
                          >
                            {item.icon}
                          </span>
                          {!collapsed && <span className="truncate">{item.name}</span>}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Alt Kullanıcı / Birim Özeti & Daraltma Butonu (Desktop) */}
        <div className="hidden lg:flex flex-col gap-1.5 p-2 border-t border-slate-800/80 shrink-0">
          {user && (
            <div
              title={collapsed ? `${user.fullName} — ${roleLabels[role] || role}` : undefined}
              className={`flex items-center rounded-lg py-1.5 bg-white/[0.03] border border-slate-800/70 ${
                collapsed ? 'justify-center px-1' : 'gap-2.5 px-2.5'
              }`}
            >
              <div className="w-7 h-7 rounded-md bg-teal-600/20 border border-teal-500/30 text-teal-300 flex items-center justify-center text-[11px] font-bold shrink-0">
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-semibold text-slate-100 truncate leading-tight">
                    {user.fullName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate leading-tight">
                    {roleLabels[role] || role}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              hideCollapsedTip();
              onToggleCollapse();
            }}
            title={collapsed ? 'Menüyü Genişlet (Ctrl+B)' : 'Menüyü Daralt (Ctrl+B)'}
            className={`w-full flex items-center rounded-lg py-1.5 text-[11px] font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors ${
              collapsed ? 'justify-center px-1' : 'justify-between px-2.5'
            }`}
          >
            {!collapsed && <span>Menüyü Daralt</span>}
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-teal-400" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Daraltılmış Mod Floating Tooltip */}
        {collapsed && collapsedTooltip && (
          <div
            role="tooltip"
            style={{ top: collapsedTooltip.top }}
            className="hidden lg:block fixed left-[66px] -translate-y-1/2 z-50 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium border border-slate-700 shadow-md pointer-events-none whitespace-nowrap"
          >
            {collapsedTooltip.label}
          </div>
        )}
      </aside>
    </>
  );
};
