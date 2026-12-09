import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import {
  TabViewState,
  WorkspaceBackgroundTask,
  WorkspaceCommand,
  WorkspaceContext,
  WorkspaceDensity,
  WorkspaceTableStats,
} from './workspaceContextShared';

const DENSITY_VALUES: WorkspaceDensity[] = ['compact', 'normal', 'comfortable'];

function readStoredDensity(username: string): WorkspaceDensity {
  if (typeof window === 'undefined') return 'normal';
  const raw = localStorage.getItem(`gebze_ekys_density_${username}`);
  if (raw && DENSITY_VALUES.includes(raw as WorkspaceDensity)) {
    return raw as WorkspaceDensity;
  }
  return 'normal';
}

function readStoredPreviewOpen(username: string): boolean {
  if (typeof window === 'undefined') return false;
  const raw = localStorage.getItem(`gebze_ekys_preview_open_${username}`);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  // 1366 gibi dar masaüstü ekranlarda varsayılan kapalı, 1440+ çözünürlüklerde varsayılan açık
  return window.innerWidth >= 1440;
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userKey = user?.username || 'anon';

  const [density, setDensityState] = useState<WorkspaceDensity>(() => readStoredDensity(userKey));
  const [isPreviewOpen, setIsPreviewOpenState] = useState<boolean>(() =>
    readStoredPreviewOpen(userKey)
  );
  const [tableStats, setTableStats] = useState<WorkspaceTableStats | null>(null);
  const [backgroundTask, setBackgroundTask] = useState<WorkspaceBackgroundTask | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const [tabTitleOverrides, setTabTitleOverrides] = useState<Record<string, string>>({});

  const tabStateRef = useRef<Record<string, TabViewState>>({});
  const commandListenersRef = useRef<Set<(cmd: WorkspaceCommand) => void>>(new Set());

  // Başarılı arka plan sorgu güncellemelerinde son eşitleme saatini tazele
  useEffect(() => {
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'success') {
        setLastSyncedAt(new Date());
      }
    });
  }, [queryClient]);

  // Kullanıcı değiştiğinde kişisel UI tercihlerini (yoğunluk & önizleme paneli) yükle
  useEffect(() => {
    setDensityState(readStoredDensity(userKey));
    setIsPreviewOpenState(readStoredPreviewOpen(userKey));
  }, [userKey]);

  // Yoğunluk özniteliğini belge köküne yansıt
  useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);

  const setDensity = useCallback(
    (next: WorkspaceDensity) => {
      setDensityState(next);
      if (typeof window !== 'undefined') {
        localStorage.setItem(`gebze_ekys_density_${userKey}`, next);
      }
    },
    [userKey]
  );

  const setPreviewOpen = useCallback(
    (open: boolean) => {
      setIsPreviewOpenState(open);
      if (typeof window !== 'undefined') {
        localStorage.setItem(`gebze_ekys_preview_open_${userKey}`, String(open));
      }
    },
    [userKey]
  );

  const togglePreview = useCallback(() => {
    setIsPreviewOpenState((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem(`gebze_ekys_preview_open_${userKey}`, String(next));
      }
      return next;
    });
  }, [userKey]);

  const markSynced = useCallback(() => {
    setLastSyncedAt(new Date());
  }, []);

  const setTabTitle = useCallback((path: string, title: string) => {
    setTabTitleOverrides((prev) => {
      if (prev[path] === title) return prev;
      return { ...prev, [path]: title };
    });
  }, []);

  const getTabState = useCallback((path: string) => tabStateRef.current[path], []);

  const setTabState = useCallback((path: string, partial: Partial<TabViewState>) => {
    tabStateRef.current[path] = {
      ...(tabStateRef.current[path] || {}),
      ...partial,
    };
  }, []);

  const dispatchCommand = useCallback((command: WorkspaceCommand) => {
    commandListenersRef.current.forEach((listener) => listener(command));
  }, []);

  const subscribeCommand = useCallback((listener: (command: WorkspaceCommand) => void) => {
    commandListenersRef.current.add(listener);
    return () => {
      commandListenersRef.current.delete(listener);
    };
  }, []);

  const value = useMemo(
    () => ({
      density,
      setDensity,
      isPreviewOpen,
      setPreviewOpen,
      togglePreview,
      tableStats,
      setTableStats,
      backgroundTask,
      setBackgroundTask,
      lastSyncedAt,
      markSynced,
      tabTitleOverrides,
      setTabTitle,
      getTabState,
      setTabState,
      dispatchCommand,
      subscribeCommand,
    }),
    [
      density,
      setDensity,
      isPreviewOpen,
      setPreviewOpen,
      togglePreview,
      tableStats,
      backgroundTask,
      lastSyncedAt,
      markSynced,
      tabTitleOverrides,
      setTabTitle,
      getTabState,
      setTabState,
      dispatchCommand,
      subscribeCommand,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};
