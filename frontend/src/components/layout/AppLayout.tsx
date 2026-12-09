import React, { useState, useMemo, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { useLocation, useNavigate, useOutlet } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { WorkspaceTabs, WorkspaceTab } from './WorkspaceTabs';
import { StatusBar } from './StatusBar';
import { BottomNav } from './BottomNav';
import { ChangePasswordModal } from '../../views/auth/ChangePasswordModal';
import { PATHS } from '../../router/paths';
import { activeModalPaths, subscribeModalPaths } from '../common/Modal';
import { hasDirtyFormOnPath, subscribeDirtyPaths } from '../../hooks/useFormGuard';
import { canRoleAccessPath, NON_PERSISTENT_PATHS } from '../../router/routeAccess';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';

const CommandPalette = lazy(() =>
  import('./CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('./KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal }))
);
const ConfirmDialog = lazy(() =>
  import('../common/ConfirmDialog').then((m) => ({ default: m.ConfirmDialog }))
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
  const { user, canWrite } = useAuth();
  const { tabTitleOverrides, getTabState, setTabState, togglePreview, markSynced, dispatchCommand } =
    useWorkspace();
  const queryClient = useQueryClient();
  const gChordRef = useRef<number>(0);
  const mainRef = useRef<HTMLElement>(null);
  const prevPathRef = useRef<string>('');
  const openTabsRef = useRef<WorkspaceTab[]>([]);

  const location = useLocation();
  const navigate = useNavigate();
  const currentOutlet = useOutlet();
  const [, setModalRevision] = useState(0);
  const [, setDirtyRevision] = useState(0);
  const [pendingCloseTabPaths, setPendingCloseTabPaths] = useState<string[] | null>(null);

  // Persist sidebar collapsed state
  const toggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('gebze_ekys_sidebar_collapsed', String(next));
      return next;
    });
  }, []);

  const requestCloseActiveTabRef = useRef<() => void>(() => {});
  const selectTabByPathRef = useRef<(path: string) => void>(() => {});

  // Global keyboard shortcuts: Ctrl+K/B/\/F/N/W/1..9, F5, /, ?, Ctrl+Tab and G+<key>
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const focusListSearch = () => {
      const searchEl = document.querySelector<HTMLInputElement>(
        '[data-search-input="true"], #asset-query'
      );
      if (searchEl) {
        searchEl.focus();
        searchEl.select();
        return true;
      }
      return false;
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();

      if (mod && keyLower === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
        return;
      }
      if (mod && keyLower === 'b') {
        e.preventDefault();
        toggleSidebarCollapse();
        return;
      }
      if (mod && e.key === '\\') {
        e.preventDefault();
        togglePreview();
        return;
      }
      if (mod && keyLower === 'f') {
        e.preventDefault();
        if (!focusListSearch()) {
          setIsCommandOpen(true);
        }
        return;
      }
      if (mod && keyLower === 'n' && canWrite) {
        e.preventDefault();
        navigate(`${PATHS.ASSETS}?new=1`);
        dispatchCommand('new-asset');
        return;
      }
      if (e.key === 'F5' || (mod && keyLower === 'r' && !e.shiftKey)) {
        e.preventDefault();
        void queryClient.invalidateQueries();
        markSynced();
        dispatchCommand('refresh');
        return;
      }
      if (mod && /^[1-9]$/.test(e.key)) {
        const targetTab = openTabsRef.current[Number(e.key) - 1];
        if (targetTab) {
          e.preventDefault();
          selectTabByPathRef.current(targetTab.path);
        }
        return;
      }
      if (mod && keyLower === 'w' && openTabsRef.current.length > 1 && !isTypingTarget(e.target)) {
        e.preventDefault();
        requestCloseActiveTabRef.current();
        return;
      }
      if (e.ctrlKey && e.key === 'Tab' && openTabsRef.current.length > 1) {
        e.preventDefault();
        const tabsList = openTabsRef.current;
        const currIdx = tabsList.findIndex((t) => t.path === location.pathname);
        const delta = e.shiftKey ? -1 : 1;
        const nextIdx = (currIdx + delta + tabsList.length) % tabsList.length;
        selectTabByPathRef.current(tabsList[nextIdx].path);
        return;
      }

      if (isTypingTarget(e.target) || mod || e.altKey) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        if (!focusListSearch()) {
          setIsCommandOpen(true);
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      const now = Date.now();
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
  }, [
    canWrite,
    dispatchCommand,
    location.pathname,
    markSynced,
    navigate,
    queryClient,
    togglePreview,
    toggleSidebarCollapse,
  ]);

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
  const currentTitle =
    tabTitleOverrides[location.pathname] ||
    (isAssetDetailPath
      ? `Varlık #${location.pathname.split('/').pop()}`
      : titleMap[location.pathname] || 'Gebze EKYS');

  const breadcrumbs = useMemo(() => {
    if (location.pathname === PATHS.DASHBOARD) {
      return [{ label: 'Ana Ekran', path: PATHS.DASHBOARD }];
    }
    if (isAssetDetailPath) {
      return [
        { label: 'Ana Ekran', path: PATHS.DASHBOARD },
        { label: 'Varlık Envanteri', path: PATHS.ASSETS },
        { label: tabTitleOverrides[location.pathname] || 'Detay Kartı' },
      ];
    }
    return [
      { label: 'Ana Ekran', path: PATHS.DASHBOARD },
      { label: currentTitle },
    ];
  }, [location.pathname, isAssetDetailPath, currentTitle, tabTitleOverrides]);

  const userKey = user?.username || 'anon';
  const tabsStorageKey = `gebze_ekys_tabs_v3_${userKey}`;

  // Multi-Tab Workspace State (kullanıcıya özel localStorage kalıcılığı + rol süzgeci)
  const [openTabs, setOpenTabs] = useState<WorkspaceTab[]>(() => {
    const fallbackTitle = tabTitleOverrides[location.pathname] || titleMap[location.pathname] || 'Ana Ekran';
    const initialTab: WorkspaceTab = {
      path: location.pathname,
      search: location.search,
      title: fallbackTitle,
    };
    if (typeof window === 'undefined' || !user?.username) {
      return [initialTab];
    }
    try {
      const raw = localStorage.getItem(`gebze_ekys_tabs_v3_${user.username}`);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceTab[];
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((t) => canRoleAccessPath(t.path, user.role));
          if (!filtered.some((t) => t.path === location.pathname) && !NON_PERSISTENT_PATHS.has(location.pathname)) {
            filtered.push(initialTab);
          }
          if (filtered.length > 0) return filtered.slice(-12);
        }
      }
    } catch {
      // Bozuk JSON yoksayılır
    }
    return [initialTab];
  });

  // Kullanıcı değiştiğinde kişisel oturum sekmelerini yükle
  useEffect(() => {
    if (!user?.username || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(`gebze_ekys_tabs_v3_${user.username}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as WorkspaceTab[];
      if (!Array.isArray(parsed)) return;
      const filtered = parsed.filter((t) => canRoleAccessPath(t.path, user.role));
      if (!filtered.some((t) => t.path === location.pathname) && !NON_PERSISTENT_PATHS.has(location.pathname)) {
        filtered.push({ path: location.pathname, search: location.search, title: currentTitle });
      }
      if (filtered.length > 0) {
        setOpenTabs(filtered.slice(-12));
      }
    } catch {
      // Yoksay
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.username, user?.role]);

  // Sekme değişikliklerini localStorage'a yaz (yalnızca oturum açmış kullanıcıya özel)
  useEffect(() => {
    if (!user?.username || typeof window === 'undefined') return;
    try {
      const sanitized = openTabs
        .filter((t) => !NON_PERSISTENT_PATHS.has(t.path))
        .map(({ path, search, title }) => ({ path, search, title }));
      localStorage.setItem(tabsStorageKey, JSON.stringify(sanitized));
    } catch {
      // Yoksay
    }
  }, [openTabs, tabsStorageKey, user?.username]);

  // Aktif rota, arama parametreleri veya dinamik başlık değiştiğinde sekmeyi ekle/güncelle
  useEffect(() => {
    setOpenTabs((prev) => {
      const idx = prev.findIndex((t) => t.path === location.pathname);
      if (idx >= 0) {
        const existing = prev[idx];
        const nextTitle = tabTitleOverrides[location.pathname] || existing.title || currentTitle;
        if (existing.search === location.search && existing.title === nextTitle) {
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...existing, search: location.search, title: nextTitle };
        return next;
      }
      const next = [
        ...prev,
        { path: location.pathname, search: location.search, title: currentTitle },
      ];
      return next.length > 12 ? next.slice(next.length - 12) : next;
    });
  }, [location.pathname, location.search, currentTitle, tabTitleOverrides]);

  // Sekme kaydırma konumunu kaydet & yeni sekmeye dönünce geri yükle
  useEffect(() => {
    const prevPath = prevPathRef.current;
    if (prevPath && prevPath !== location.pathname && mainRef.current) {
      setTabState(prevPath, { scrollTop: mainRef.current.scrollTop });
    }
    prevPathRef.current = location.pathname;
    const saved = getTabState(location.pathname);
    if (mainRef.current) {
      const targetScroll = saved?.scrollTop || 0;
      window.requestAnimationFrame(() => {
        if (mainRef.current) mainRef.current.scrollTop = targetScroll;
      });
    }
  }, [location.pathname, getTabState, setTabState]);

  useEffect(() => {
    return subscribeDirtyPaths(() => setDirtyRevision((r) => r + 1));
  }, []);

  const executeClosePaths = useCallback(
    (pathsToClose: string[]) => {
      const closeSet = new Set(pathsToClose);
      setOpenTabs((prev) => {
        const remaining = prev.filter((t) => !closeSet.has(t.path));
        if (remaining.length === 0) {
          const fallback: WorkspaceTab = {
            path: PATHS.DASHBOARD,
            title: titleMap[PATHS.DASHBOARD] || 'Ana Ekran',
          };
          if (location.pathname !== PATHS.DASHBOARD) {
            navigate(PATHS.DASHBOARD);
          }
          return [fallback];
        }
        if (closeSet.has(location.pathname)) {
          const closedIdx = prev.findIndex((t) => t.path === location.pathname);
          const nextTarget =
            remaining[Math.min(Math.max(0, closedIdx - 1), remaining.length - 1)] || remaining[0];
          if (nextTarget) {
            navigate(`${nextTarget.path}${nextTarget.search || ''}`);
          }
        }
        return remaining;
      });
    },
    [location.pathname, navigate, titleMap]
  );

  const requestClosePaths = useCallback(
    (pathsToClose: string[]) => {
      const hasDirty = pathsToClose.some((p) => hasDirtyFormOnPath(p));
      if (hasDirty) {
        setPendingCloseTabPaths(pathsToClose);
        return;
      }
      executeClosePaths(pathsToClose);
    },
    [executeClosePaths]
  );

  const handleCloseTab = (pathToClose: string) => {
    if (openTabs.length <= 1) return;
    requestClosePaths([pathToClose]);
  };

  const handleCloseOtherTabs = () => {
    const others = openTabs.filter((t) => t.path !== location.pathname).map((t) => t.path);
    if (others.length > 0) requestClosePaths(others);
  };

  const handleCloseRightTabs = (fromPath: string) => {
    const idx = openTabs.findIndex((t) => t.path === fromPath);
    if (idx < 0 || idx >= openTabs.length - 1) return;
    const rightPaths = openTabs.slice(idx + 1).map((t) => t.path);
    requestClosePaths(rightPaths);
  };

  const handleCloseAllTabs = () => {
    const dirtyPaths = openTabs.filter((t) => hasDirtyFormOnPath(t.path)).map((t) => t.path);
    if (dirtyPaths.length > 0) {
      setPendingCloseTabPaths(openTabs.map((t) => t.path));
      return;
    }
    const dashTab: WorkspaceTab = {
      path: PATHS.DASHBOARD,
      title: titleMap[PATHS.DASHBOARD] || 'Ana Ekran',
    };
    setOpenTabs([dashTab]);
    if (location.pathname !== PATHS.DASHBOARD) navigate(PATHS.DASHBOARD);
  };

  const handleReorderTabs = (fromIndex: number, toIndex: number) => {
    setOpenTabs((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleSelectTab = useCallback(
    (targetPath: string) => {
      const target = openTabs.find((t) => t.path === targetPath);
      const search = target?.search || '';
      navigate(`${targetPath}${search}`);
    },
    [navigate, openTabs]
  );

  openTabsRef.current = openTabs;
  selectTabByPathRef.current = handleSelectTab;
  requestCloseActiveTabRef.current = () => {
    if (openTabs.length > 1) {
      requestClosePaths([location.pathname]);
    }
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
      <div className="relative z-[60] shrink-0 print:hidden">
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
              tabs={openTabs.map((t) => ({
                ...t,
                title: tabTitleOverrides[t.path] || t.title,
                dirty: hasDirtyFormOnPath(t.path),
              }))}
              activePath={location.pathname}
              breadcrumbs={breadcrumbs}
              onNavigateBreadcrumb={(path) => navigate(path)}
              onSelect={handleSelectTab}
              onClose={handleCloseTab}
              onCloseOthers={handleCloseOtherTabs}
              onCloseRight={handleCloseRightTabs}
              onCloseAll={handleCloseAllTabs}
              onReorder={handleReorderTabs}
            />
          </div>

          {/* Bağımsız Kaydırılabilir Uygulama Çalışma Alanı (tam genişlik, max-w yok) */}
          <main
            ref={mainRef}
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

      {/* Kirli Sekme Kapatma Onayı */}
      {pendingCloseTabPaths && (
        <Suspense fallback={null}>
          <ConfirmDialog
            isOpen={Boolean(pendingCloseTabPaths)}
            onClose={() => setPendingCloseTabPaths(null)}
            onConfirm={() => {
              const target = pendingCloseTabPaths;
              setPendingCloseTabPaths(null);
              executeClosePaths(target);
            }}
            variant="warning"
            title="Kaydedilmemiş Değişiklikler"
            description="Kapatmak istediğiniz sekmede kaydedilmemiş form değişiklikleri bulunuyor. Sekmeyi kapatırsanız değişiklikler kaybolacaktır."
            confirmLabel="Değişiklikleri Yoksay ve Kapat"
            cancelLabel="Sekmede Kal"
          />
        </Suspense>
      )}
    </div>
  );
};
