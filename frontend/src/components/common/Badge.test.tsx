import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_LIFECYCLE_STATUSES, getStatusMeta } from './badgeMeta';
import { StatusBadge } from './Badge';

describe('StatusBadge & 11 lifecycle statuses', () => {
  it('provides distinct icon and label for all 11 lifecycle statuses', () => {
    const iconsSeen = new Set<string>();
    const labelsSeen = new Set<string>();

    for (const status of ALL_LIFECYCLE_STATUSES) {
      const meta = getStatusMeta(status);
      expect(meta.label).toBeTruthy();
      expect(meta.label).not.toBe('-');
      iconsSeen.add(meta.icon);
      labelsSeen.add(meta.label);

      const html = renderToStaticMarkup(React.createElement(StatusBadge, { status }));
      expect(html).toContain(meta.label);
      expect(html).toContain('<svg');
    }

    expect(ALL_LIFECYCLE_STATUSES.length).toBe(11);
    expect(iconsSeen.size).toBe(11);
    expect(labelsSeen.size).toBe(11);
  });

  it('normalizes general statuses cleanly', () => {
    expect(getStatusMeta('Aktif').variant).toBe('success');
    expect(getStatusMeta('BAKIMDA').variant).toBe('warning');
    expect(getStatusMeta('ZAYIAT_CALINMA').variant).toBe('danger');
  });
});
