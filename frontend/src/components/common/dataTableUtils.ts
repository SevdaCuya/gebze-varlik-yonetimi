export type TableDensity = 'compact' | 'normal' | 'comfortable';

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export interface SavedTableFilter {
  id: string;
  name: string;
  filters: Record<string, string>;
}

const DENSITY_PREFIX = 'gebze_ekys_table_density_';
const SAVED_FILTER_PREFIX = 'gebze_ekys_table_filters_';
const COL_VIS_PREFIX = 'gebze_ekys_table_cols_';

export const DENSITY_LABELS: Record<TableDensity, string> = {
  comfortable: 'Rahat',
  normal: 'Normal',
  compact: 'Sıkı',
};

export const DENSITY_CELL_PADDING: Record<TableDensity, string> = {
  comfortable: 'px-3.5 py-3.5',
  normal: 'px-3 py-2.5',
  compact: 'px-2.5 py-1.5',
};

export function loadTableDensity(tableId: string): TableDensity {
  if (typeof window === 'undefined') return 'normal';
  try {
    const val = localStorage.getItem(`${DENSITY_PREFIX}${tableId}`);
    if (val === 'compact' || val === 'normal' || val === 'comfortable') return val;
  } catch {
    // ignore storage errors
  }
  return 'normal';
}

export function saveTableDensity(tableId: string, density: TableDensity): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${DENSITY_PREFIX}${tableId}`, density);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedFilters(tableId: string): SavedTableFilter[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${SAVED_FILTER_PREFIX}${tableId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedFilters(tableId: string, list: SavedTableFilter[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${SAVED_FILTER_PREFIX}${tableId}`, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function loadColumnVisibility(tableId: string): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${COL_VIS_PREFIX}${tableId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveColumnVisibility(tableId: string, vis: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${COL_VIS_PREFIX}${tableId}`, JSON.stringify(vis));
  } catch {
    // ignore storage errors
  }
}

export function buildCsvFromRecords(
  rows: Record<string, unknown>[],
  columns?: Array<{ key: string; header: string }>
): string {
  if (rows.length === 0) return '';
  const cols =
    columns && columns.length > 0
      ? columns
      : Object.keys(rows[0]).map((k) => ({ key: k, header: k }));

  const escapeCell = (val: unknown): string => {
    const raw = val == null ? '' : String(val);
    const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const headerLine = cols.map((c) => escapeCell(c.header)).join(';');
  const bodyLines = rows.map((row) =>
    cols.map((c) => escapeCell(row[c.key])).join(';')
  );
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
}
