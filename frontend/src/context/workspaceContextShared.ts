import { createContext } from 'react';

export type WorkspaceDensity = 'compact' | 'normal' | 'comfortable';

export type WorkspaceCommand =
  | 'new-asset'
  | 'export-csv'
  | 'refresh'
  | 'focus-search'
  | 'print';

export interface WorkspaceTableStats {
  total?: number;
  loaded?: number;
  selectedCount: number;
  label?: string;
}

export interface WorkspaceBackgroundTask {
  label: string;
  progress?: number;
}

export interface TabViewState {
  search?: string;
  scrollTop?: number;
  selectedId?: string | number | null;
}

export interface WorkspaceContextType {
  density: WorkspaceDensity;
  setDensity: (density: WorkspaceDensity) => void;
  isPreviewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
  togglePreview: () => void;
  tableStats: WorkspaceTableStats | null;
  setTableStats: (stats: WorkspaceTableStats | null) => void;
  backgroundTask: WorkspaceBackgroundTask | null;
  setBackgroundTask: (task: WorkspaceBackgroundTask | null) => void;
  lastSyncedAt: Date;
  markSynced: () => void;
  tabTitleOverrides: Record<string, string>;
  setTabTitle: (path: string, title: string) => void;
  getTabState: (path: string) => TabViewState | undefined;
  setTabState: (path: string, partial: Partial<TabViewState>) => void;
  dispatchCommand: (command: WorkspaceCommand) => void;
  subscribeCommand: (listener: (command: WorkspaceCommand) => void) => () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);
