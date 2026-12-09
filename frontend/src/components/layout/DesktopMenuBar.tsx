import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PATHS } from '../../router/paths';
import { useAuth } from '../../hooks/useAuth';
import { useWorkspace } from '../../hooks/useWorkspace';

interface DesktopMenuBarProps {
  onOpenCommandPalette: () => void;
  onToggleSidebarCollapse: () => void;
  onToggleTheme: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
}

interface MenuEntry {
  id: string;
  label?: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  type?: 'item' | 'separator';
  onSelect?: () => void;
}

interface TopMenuDef {
  id: string;
  label: string;
  altKey: string;
  items: MenuEntry[];
}

export const DesktopMenuBar: React.FC<DesktopMenuBarProps> = ({
  onOpenCommandPalette,
  onToggleSidebarCollapse,
  onToggleTheme,
  onOpenShortcuts,
  onOpenAbout,
}) => {
  const { user, canWrite, logout } = useAuth();
  const {
    density,
    setDensity,
    isPreviewOpen,
    togglePreview,
    dispatchCommand,
    markSynced,
  } = useWorkspace();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [openMenuIdx, setOpenMenuIdx] = useState<number | null>(null);
  const [focusedTopIdx, setFocusedTopIdx] = useState(0);
  const [activeItemIdx, setActiveItemIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const topButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isStaff = user?.role === 'STAFF';
  const isAdminOrAuditor = user?.role === 'ADMIN' || user?.role === 'AUDITOR';

  const menus = useMemo<TopMenuDef[]>(
    () => [
      {
        id: 'file',
        label: 'Dosya',
        altKey: 'd',
        items: [
          {
            id: 'new-asset',
            label: 'Yeni Varlık Tanımla',
            shortcut: 'Ctrl+N',
            disabled: !canWrite,
            onSelect: () => {
              navigate(`${PATHS.ASSETS}?new=1`);
              dispatchCommand('new-asset');
            },
          },
          {
            id: 'export-csv',
            label: 'Envanteri CSV Dışa Aktar',
            onSelect: () => {
              if (window.location.pathname === PATHS.ASSETS) {
                dispatchCommand('export-csv');
              } else {
                navigate(PATHS.ASSETS);
              }
            },
          },
          {
            id: 'print',
            label: 'Görünümü Yazdır',
            shortcut: 'Ctrl+P',
            onSelect: () => window.print(),
          },
          { id: 'sep-file-1', type: 'separator' },
          {
            id: 'logout',
            label: 'Güvenli Çıkış',
            onSelect: () => logout(),
          },
        ],
      },
      {
        id: 'edit',
        label: 'Düzen',
        altKey: 'u',
        items: [
          {
            id: 'command-palette',
            label: 'Komut Paleti & Hızlı Arama',
            shortcut: 'Ctrl+K',
            onSelect: onOpenCommandPalette,
          },
          {
            id: 'focus-search',
            label: 'Listede Ara / Süz',
            shortcut: '/',
            onSelect: () => dispatchCommand('focus-search'),
          },
          { id: 'sep-edit-1', type: 'separator' },
          {
            id: 'refresh-data',
            label: 'Verileri Yenile',
            shortcut: 'F5',
            onSelect: () => {
              void queryClient.invalidateQueries();
              markSynced();
              dispatchCommand('refresh');
            },
          },
        ],
      },
      {
        id: 'view',
        label: 'Görünüm',
        altKey: 'g',
        items: [
          {
            id: 'toggle-sidebar',
            label: 'Sol Menüyü Daralt / Genişlet',
            shortcut: 'Ctrl+B',
            onSelect: onToggleSidebarCollapse,
          },
          {
            id: 'toggle-preview',
            label: 'Önizleme Panelini Göster / Gizle',
            shortcut: 'Ctrl+\\',
            checked: isPreviewOpen,
            onSelect: togglePreview,
          },
          { id: 'sep-view-1', type: 'separator' },
          {
            id: 'density-compact',
            label: 'Yoğunluk: Sıkı',
            checked: density === 'compact',
            onSelect: () => setDensity('compact'),
          },
          {
            id: 'density-normal',
            label: 'Yoğunluk: Normal',
            checked: density === 'normal',
            onSelect: () => setDensity('normal'),
          },
          {
            id: 'density-comfortable',
            label: 'Yoğunluk: Rahat',
            checked: density === 'comfortable',
            onSelect: () => setDensity('comfortable'),
          },
          { id: 'sep-view-2', type: 'separator' },
          {
            id: 'toggle-theme',
            label: 'Açık / Koyu Tema Değiştir',
            onSelect: onToggleTheme,
          },
        ],
      },
      {
        id: 'asset',
        label: 'Varlık',
        altKey: 'v',
        items: [
          {
            id: 'nav-assets',
            label: 'Demirbaş & Varlık Envanteri',
            onSelect: () => navigate(PATHS.ASSETS),
          },
          {
            id: 'nav-assignments',
            label: 'Zimmet İşlemleri',
            onSelect: () => navigate(PATHS.ASSIGNMENTS),
          },
          {
            id: 'nav-maintenances',
            label: 'Bakım & Onarım',
            disabled: isStaff,
            onSelect: () => navigate(PATHS.MAINTENANCES),
          },
          {
            id: 'nav-movements',
            label: 'Hareket & Transfer',
            onSelect: () => navigate(PATHS.MOVEMENTS),
          },
          {
            id: 'nav-counting',
            label: 'Sayım & Kontrol',
            disabled: isStaff,
            onSelect: () => navigate(PATHS.COUNTING),
          },
        ],
      },
      {
        id: 'reports',
        label: 'Raporlar',
        altKey: 'r',
        items: [
          {
            id: 'nav-dashboard',
            label: 'Yönetici Gösterge Paneli',
            onSelect: () => navigate(PATHS.DASHBOARD),
          },
          {
            id: 'nav-reports',
            label: 'Amortisman & Analiz Raporları',
            disabled: isStaff,
            onSelect: () => navigate(PATHS.REPORTS),
          },
          {
            id: 'nav-omis',
            label: 'OMİS E-Taşınır & Defterler',
            disabled: isStaff,
            onSelect: () => navigate(PATHS.OMIS),
          },
          {
            id: 'nav-audit',
            label: 'Denetim Günlüğü',
            disabled: !isAdminOrAuditor,
            onSelect: () => navigate(PATHS.AUDIT),
          },
        ],
      },
      {
        id: 'help',
        label: 'Yardım',
        altKey: 'y',
        items: [
          {
            id: 'shortcuts',
            label: 'Klavye Kısayolları',
            shortcut: '?',
            onSelect: onOpenShortcuts,
          },
          { id: 'sep-help-1', type: 'separator' },
          {
            id: 'about',
            label: 'GEBZE-EKYS Hakkında',
            onSelect: onOpenAbout,
          },
        ],
      },
    ],
    [
      canWrite,
      density,
      dispatchCommand,
      isAdminOrAuditor,
      isPreviewOpen,
      isStaff,
      logout,
      markSynced,
      navigate,
      onOpenAbout,
      onOpenCommandPalette,
      onOpenShortcuts,
      onToggleSidebarCollapse,
      onToggleTheme,
      queryClient,
      setDensity,
      togglePreview,
    ]
  );

  // Dış tıklama + Alt+<harf> + Escape
  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenuIdx(null);
      }
    };
    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openMenuIdx !== null) {
        const prevIdx = openMenuIdx;
        setOpenMenuIdx(null);
        topButtonRefs.current[prevIdx]?.focus();
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
        ) {
          return;
        }
        const k = e.key.toLowerCase();
        const foundIdx = menus.findIndex((m) => m.altKey === k);
        if (foundIdx >= 0) {
          e.preventDefault();
          setFocusedTopIdx(foundIdx);
          setOpenMenuIdx(foundIdx);
          setActiveItemIdx(0);
        }
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onDocKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onDocKeyDown);
    };
  }, [menus, openMenuIdx]);

  // Açılan alt menüde ilk geçerli öğeye odaklan
  useEffect(() => {
    if (openMenuIdx === null) return;
    const items = menus[openMenuIdx]?.items || [];
    const firstValid = items.findIndex((it) => it.type !== 'separator' && !it.disabled);
    const idx = firstValid >= 0 ? firstValid : 0;
    setActiveItemIdx(idx);
    const timer = window.setTimeout(() => {
      menuItemRefs.current[idx]?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [openMenuIdx, menus]);

  const handleTopKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % menus.length;
      setFocusedTopIdx(next);
      topButtonRefs.current[next]?.focus();
      if (openMenuIdx !== null) setOpenMenuIdx(next);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + menus.length) % menus.length;
      setFocusedTopIdx(prev);
      topButtonRefs.current[prev]?.focus();
      if (openMenuIdx !== null) setOpenMenuIdx(prev);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setFocusedTopIdx(idx);
      setOpenMenuIdx(idx);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent, items: MenuEntry[]) => {
    const validIndices = items
      .map((item, i) => (item.type !== 'separator' && !item.disabled ? i : -1))
      .filter((i) => i >= 0);

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = ((openMenuIdx ?? 0) + 1) % menus.length;
      setFocusedTopIdx(next);
      setOpenMenuIdx(next);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = ((openMenuIdx ?? 0) - 1 + menus.length) % menus.length;
      setFocusedTopIdx(prev);
      setOpenMenuIdx(prev);
      return;
    }
    if (validIndices.length === 0) return;

    const currentPos = validIndices.indexOf(activeItemIdx);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = validIndices[(currentPos + 1) % validIndices.length];
      setActiveItemIdx(next);
      menuItemRefs.current[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = validIndices[(currentPos - 1 + validIndices.length) % validIndices.length];
      setActiveItemIdx(prev);
      menuItemRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = validIndices[0];
      setActiveItemIdx(first);
      menuItemRefs.current[first]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = validIndices[validIndices.length - 1];
      setActiveItemIdx(last);
      menuItemRefs.current[last]?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      role="menubar"
      aria-label="Uygulama menü çubuğu"
      className="hidden lg:flex items-center gap-0.5 ml-2 relative desktop-chrome"
    >
      {menus.map((menu, idx) => {
        const isOpen = openMenuIdx === idx;
        return (
          <div key={menu.id} className="relative">
            <button
              ref={(el) => {
                topButtonRefs.current[idx] = el;
              }}
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              tabIndex={focusedTopIdx === idx ? 0 : -1}
              onClick={() => {
                setFocusedTopIdx(idx);
                setOpenMenuIdx((prev) => (prev === idx ? null : idx));
              }}
              onMouseEnter={() => {
                if (openMenuIdx !== null && openMenuIdx !== idx) {
                  setFocusedTopIdx(idx);
                  setOpenMenuIdx(idx);
                }
              }}
              onKeyDown={(e) => handleTopKeyDown(e, idx)}
              className={`px-2 py-1 rounded text-[12px] font-medium transition-colors duration-100 ${
                isOpen
                  ? 'bg-subtle text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-subtle hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {menu.label}
            </button>

            {isOpen && (
              <div
                role="menu"
                aria-label={menu.label}
                onKeyDown={(e) => handleMenuKeyDown(e, menu.items)}
                className="absolute left-0 top-full mt-1 min-w-[240px] bg-surface border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 z-[80] animate-modal-enter"
              >
                {menu.items.map((item, itemIdx) => {
                  if (item.type === 'separator') {
                    return (
                      <div
                        key={item.id}
                        role="separator"
                        className="my-1 border-t border-slate-200 dark:border-slate-800"
                      />
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        menuItemRefs.current[itemIdx] = el;
                      }}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      aria-disabled={item.disabled || undefined}
                      tabIndex={-1}
                      onClick={() => {
                        if (item.disabled) return;
                        setOpenMenuIdx(null);
                        item.onSelect?.();
                      }}
                      className={`w-full px-3 py-1.5 text-left text-[12px] flex items-center justify-between gap-4 transition-colors duration-75 ${
                        item.disabled
                          ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:text-teal-800 dark:hover:text-teal-200 focus:bg-teal-50 dark:focus:bg-teal-950/50 focus:outline-none'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="w-3 text-center text-teal-600 dark:text-teal-400 font-bold">
                          {item.checked ? '✓' : ''}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <span className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
