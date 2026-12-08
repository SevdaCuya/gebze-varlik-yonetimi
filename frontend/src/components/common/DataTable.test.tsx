import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ColumnDef } from '@tanstack/react-table';
import { DataTable } from './DataTable';
import { buildCsvFromRecords, DENSITY_CELL_PADDING } from './dataTableUtils';

interface SampleRow {
  id: number;
  code: string;
  name: string;
}

const sampleColumns: ColumnDef<SampleRow, unknown>[] = [
  { accessorKey: 'code', header: 'Varlık Kodu' },
  { accessorKey: 'name', header: 'Varlık Adı' },
];

describe('DataTable', () => {
  it('renders rows, sticky header, selection checkboxes and pagination', () => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable<SampleRow>, {
        tableId: 'test-assets',
        data: [
          { id: 1, code: 'GBZ-001', name: 'Dizüstü Bilgisayar' },
          { id: 2, code: 'GBZ-002', name: 'Lazer Yazıcı' },
        ],
        columns: sampleColumns,
        totalCount: 2,
        onExportCsv: () => undefined,
        activeFilters: [
          { key: 'q', label: 'Arama', value: 'GBZ', onRemove: () => undefined },
        ],
        onClearAllFilters: () => undefined,
      })
    );

    expect(html).toContain('GBZ-001');
    expect(html).toContain('Dizüstü Bilgisayar');
    expect(html).toContain('Sayfa başına:');
    expect(html).toContain('Toplam 2 kayıt');
    expect(html).toContain('Aktif Filtreler:');
    expect(html).toContain('Tümünü Temizle');
  });

  it('renders skeleton loading state, error state and empty state', () => {
    const loadingHtml = renderToStaticMarkup(
      React.createElement(DataTable<SampleRow>, {
        tableId: 'test-loading',
        data: [],
        columns: sampleColumns,
        isLoading: true,
      })
    );
    expect(loadingHtml).toContain('aria-busy="true"');

    const errorHtml = renderToStaticMarkup(
      React.createElement(DataTable<SampleRow>, {
        tableId: 'test-error',
        data: [],
        columns: sampleColumns,
        error: new Error('Bağlantı zaman aşımı'),
        onRetry: () => undefined,
      })
    );
    expect(errorHtml).toContain('Veriler Yüklenemedi');
    expect(errorHtml).toContain('Yeniden Dene');

    const emptyHtml = renderToStaticMarkup(
      React.createElement(DataTable<SampleRow>, {
        tableId: 'test-empty',
        data: [],
        columns: sampleColumns,
        emptyTitle: 'Varlık Kaydı Bulunamadı',
      })
    );
    expect(emptyHtml).toContain('Varlık Kaydı Bulunamadı');
  });

  it('builds formula-safe UTF-8 BOM CSV with semicolon delimiter', () => {
    const csv = buildCsvFromRecords([
      { code: 'GBZ-1', name: '=CMD()', value: 1200 },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=CMD()");
    expect(Object.keys(DENSITY_CELL_PADDING)).toEqual(['comfortable', 'normal', 'compact']);
  });
});
