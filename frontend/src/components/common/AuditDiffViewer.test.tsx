import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseAuditDiff } from './auditDiffUtils';
import { AuditDiffViewer } from './AuditDiffViewer';

describe('AuditDiffViewer & parseAuditDiff', () => {
  it('parses structured JSON diffs and isolates changed fields', () => {
    const parsed = parseAuditDiff(
      JSON.stringify({ status: 'IN_STOCK', assignee: '', estimatedValue: 15000 }),
      JSON.stringify({ status: 'ASSIGNED', assignee: 'Ahmet Yılmaz', estimatedValue: 15000 })
    );

    expect(parsed.isStructured).toBe(true);
    const changed = parsed.rows.filter((r) => r.changed);
    expect(changed.map((r) => r.field)).toEqual(['status', 'assignee']);
    expect(changed[0].oldValue).toBe('IN_STOCK');
    expect(changed[0].newValue).toBe('ASSIGNED');
  });

  it('falls back gracefully for plain non-JSON strings', () => {
    const parsed = parseAuditDiff('Eski Değer Metni', 'Yeni Değer Metni');
    expect(parsed.isStructured).toBe(false);
    expect(parsed.rawOld).toBe('Eski Değer Metni');
    expect(parsed.rawNew).toBe('Yeni Değer Metni');

    const html = renderToStaticMarkup(
      <AuditDiffViewer oldValueJson="Eski Değer Metni" newValueJson="Yeni Değer Metni" />
    );
    expect(html).toContain('Eski Değer Metni');
    expect(html).toContain('Yeni Değer Metni');
  });

  it('renders localized field labels in static markup', () => {
    const html = renderToStaticMarkup(
      <AuditDiffViewer
        oldValueJson={JSON.stringify({ lifecycleStatus: 'IN_STOCK' })}
        newValueJson={JSON.stringify({ lifecycleStatus: 'ASSIGNED' })}
      />
    );
    expect(html).toContain('Yaşam Döngüsü');
    expect(html).toContain('IN_STOCK');
    expect(html).toContain('ASSIGNED');
  });
});
