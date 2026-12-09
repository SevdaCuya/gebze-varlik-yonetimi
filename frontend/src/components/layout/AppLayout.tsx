import React, { useState, useMemo, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { WorkspaceTabs, WorkspaceTab } from './WorkspaceTabs';
import { StatusBar } from './StatusBar';
import { BottomNav } from './BottomNav';
import { ChangePasswordModal } from '../../views/auth/ChangePasswordModal';
import { PATHS } from '../../router/paths';
import { activeModalPaths, subscribeModalPaths } from '../common/Modal';
import { useTheme } from '../../context/ThemeContext';

const CommandPalette = lazy(() =>
  import('./CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('./KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal }))
);

export const AppLayout: React.FC = () => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('gebze_ekys_sidebar_collapsed') === 'true';
  });
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const gChordRef = useRef<number>(0);

  const location = useLocation();
  const navigate = useNavigate();
  const currentOutlet = useOutlet();
  const [, setModalRevision] = useState(0);

  // Persist sidebar collapsed state
  const toggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('gebze_ekys_sidebar_collapsed', String(next));
      return next;
    });
  }, []);

  // Global keyboard shortcuts: Ctrl+K, Ctrl+B, ? (Shortcuts), and G+<key> chord navigation
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebarCollapse();
        return;
      }
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      const now = Date.now();
      const keyLower = e.key.toLowerCase();
      if (keyLower === 'g') {
        gChordRef.current = now;
        return;
      }

      if (now - gChordRef.current < 900) {
        gChordRef.current = 0;
        if (keyLower === 'd') navigate(PATHS.DASHBOARD);
        else if (keyLower === 'a') navigate(PATHS.ASSETS);
        else if (keyLower === 'p') navigate(PATHS.PERSONNEL);
        else if (keyLower === 'z') navigate(PATHS.ASSIGNMENTS);
        else if (keyLower === 'r') navigate(PATHS.REPORTS);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [toggleSidebarCollapse, navigate]);

  const titleMap = useMemo<Record<string, string>>(
    () => ({
      [PATHS.DASHBOARD]: 'Ana Ekran',
      [PATHS.TREE]: 'Kurumsal Ağaç',
      [PATHS.LOCATIONS]: 'Binalar & Odalar',
      [PATHS.REAL_ESTATES]: 'Taşınmazlar',
      [PATHS.CBS_URBAN]: 'CBS Harita & Kent Varlıkları',
      [PATHS.DEPARTMENTS]: 'Müdürlükler',
      [PATHS.PERSONNEL]: 'Personel',
      [PATHS.ASSETS]: 'Varlık Envanteri',
      [PATHS.OMIS]: 'OMİS E-Taşınır & Defterler',
      [PATHS.CATEGORIES]: 'Kategoriler',
      [PATHS.ASSIGNMENTS]: 'Zimmet İşlemleri',
      [PATHS.MAINTENANCES]: 'Bakım & Onarım',
      [PATHS.MOVEMENTS]: 'Hareket & Transfer',
      [PATHS.STOCK]: 'Depo & Stok',
      [PATHS.FLEET]: 'Araç & Filo',
      [PATHS.PROCUREMENT]: 'Satın Alma',
      [PATHS.COUNTING]: 'Sayım & Kontrol',
      [PATHS.APPROVALS]: 'Dört Göz Onayları',
      [PATHS.QRCODES]: 'QR & Etiketler',
      [PATHS.DOCUMENTS]: 'Belge Arşivi',
      [PATHS.REPORTS]: 'Raporlama',
      [PATHS.AUDIT]: 'Denetim Günlüğü',
      [PATHS.USERS]: 'Kullanıcılar',
      [PATHS.SETTINGS]: 'Sistem Ayarları',
    }),
    []
  );

  const isAssetDetailPath = /^\/assets\/\d+$/.test(location.pathname);
  const currentTitle = isAssetDetailPath
    ? 'Varlık Detay Kartı'
    : titleMap[location.pathname] || 'Gebze EKYS';

  const breadcrumbs = useMemo(() => {
    if (location.pathname === PATHS.DASHBOARD) {
      return [{ label: 'Ana Ekran', path: PATHS.DASHBOARD }];
    }
    if (isAssetDetailPath) {
      return [
        { label: 'Ana Ekran', path: PATHS.DASHBOARD },
        { label: 'Varlık Envanteri', path: PATHS.ASSETS },
        { label: 'Detay Kartı' },
      ];
    }
    return [
      { label: 'Ana Ekran', path: PATHS.DASHBOARD },
      { label: currentTitle },
    ];
  }, [location.pathname, isAssetDetailPath, currentTitle]);

  // Multi-Tab Workspace State
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>(() => [
    { path: location.pathname, title: titleMap[location.pathname] || 'Ana Ekran' },
  ]);

  useEffect(() => {
    const title = currentTitle;
    setOpenTabs((prev) => {
      if (prev.some((t) => t.path === location.pathname)) {
        return prev;
      }
      const next = [...prev, { path: location.pathname, title }];
      return next.length > 10 ? next.slice(next.length - 10) : next;
    });
  }, [location.pathname, currentTitle]);

  const handleCloseTab = (pathToClose: string) => {
    setOpenTabs((prev) => {
      if (prev.length <= 1) return prev;
      const idx = prev.findIndex((t) => t.path === pathToClose);
      const next = prev.filter((t) => t.path !== pathToClose);
      if (pathToClose === location.pathname) {
        const fallback = next[Math.max(0, idx - 1)] || next[0];
        if (fallback) navigate(fallback.path);
      }
      return next;
    });
  };

  const handleCloseOtherTabs = () => {
    setOpenTabs([{ path: location.pathname, title: currentTitle }]);
  };

  // Desktop Keep-Alive Page Cache (preserves open modals across tab switches)
  const pageCacheRef = useRef<Record<string, React.ReactNode>>({});

  useEffect(() => {
    return subscribeModalPaths(() => {
      let changed = false;
      Object.keys(pageCacheRef.current).forEach((path) => {
        if (path !== location.pathname && !activeModalPaths.has(path)) {
          delete pageCacheRef.current[path];
          changed = true;
        }
      });
      if (changed) {
        setModalRevision((r) => r + 1);
      }
    });
  }, [location.pathname]);

  if (currentOutlet) {
    pageCacheRef.current[location.pathname] = currentOutlet;
  }

  Object.keys(pageCacheRef.current).forEach((path) => {
    if (path !== location.pathname && !activeModalPaths.has(path)) {
      delete pageCacheRef.current[path];
    }
  });

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-canvas text-slate-900 dark:text-slate-100">
      {/* WCAG 2.1 AA Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[10001] focus:px-3 focus:py-1.5 focus:bg-teal-700 focus:text-white focus:rounded-lg focus:shadow-xl focus:font-bold"
      >
        Ana İçeriğe Atla
      </a>

      {/* Sabit Uygulama Başlık Çubuğu (Tam Genişlik Masaüstü Pencere Çerçevesi) */}
      <div className="shrink-0 print:hidden">
        <TopBar
          onToggleSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          onToggleSidebarCollapse={toggleSidebarCollapse}
          onOpenCommandPalette={() => setIsCommandOpen(true)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          title={currentTitle}
        />
      </div>

      {/* Ana Uygulama Gövdesi: Sol Rail + Sağ Çalışma Alanı */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
          collapsed={isSidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
        />

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Sekme Çubuğu: Mobilde gizlenir, desktopta sekmeli çalışma sağlar */}
          <div className="hidden md:block shrink-0 print:hidden">
            <WorkspaceTabs
              tabs={openTabs}
              activePath={location.pathname}
              breadcrumbs={breadcrumbs}
              onNavigateBreadcrumb={(path) => navigate(path)}
              onSelect={(path) => navigate(path)}
              onClose={handleCloseTab}
              onCloseOthers={handleCloseOtherTabs}
            />
          </div>

          {/* Bağımsız Kaydırılabilir Uygulama Çalışma Alanı (tam genişlik, max-w yok) */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-4 py-2.5 pb-16 md:pb-3 focus:outline-none"
          >
            <div className="relative w-full min-h-full">
              {Object.entries(pageCacheRef.current).map(([path, component]) => {
                const isCurrent = path === location.pathname;
                return (
                  <div
                    key={path}
                    style={{ display: isCurrent ? 'block' : 'none' }}
                    className={isCurrent ? 'animate-page-enter' : ''}
                    aria-hidden={!isCurrent}
                  >
                    {component}
                  </div>
                );
              })}
            </div>
          </main>
        </div>
      </div>

      {/* Alt Uygulama Durum Çubuğu (Desktop) */}
      <div className="hidden md:block shrink-0 print:hidden">
        <StatusBar
          openTabsCount={openTabs.length}
          onOpenCommandPalette={() => setIsCommandOpen(true)}
          onToggleSidebar={toggleSidebarCollapse}
        />
      </div>

      {/* Mobil Uygulama Alt Navigasyon Barı (Mobil) */}
      <div className="print:hidden">
        <BottomNav onOpenMenu={() => setIsMobileSidebarOpen(true)} />
      </div>

      {/* Global Komut Paleti (Ctrl+K) */}
      {isCommandOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
            onToggleSidebarCollapse={toggleSidebarCollapse}
            onToggleTheme={toggleTheme}
            onOpenShortcuts={() => setIsShortcutsOpen(true)}
            isDark={isDark}
          />
        </Suspense>
      )}

      {/* Klavye Kısayolları Yardım Penceresi (?) */}
      {isShortcutsOpen && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal
            isOpen={isShortcutsOpen}
            onClose={() => setIsShortcutsOpen(false)}
          />
        </Suspense>
      )}

      {/* Zorunlu Şifre Değiştirme Modalı */}
      <ChangePasswordModal />
    </div>
  );
};
