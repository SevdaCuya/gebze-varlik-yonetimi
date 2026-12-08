import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { SkeletonCard, SkeletonTableRows } from './Skeleton';
import { evaluatePasswordRules } from '../../views/auth/passwordRules';

describe('B6 feedback components & password rules', () => {
  it('renders EmptyState with title, description and optional action button', () => {
    const html = renderToStaticMarkup(
      <EmptyState
        title="Kayıt Bulunamadı"
        description="Filtreleri temizleyip tekrar deneyin."
        actionLabel="Filtreyi Sıfırla"
        onAction={() => {}}
      />
    );
    expect(html).toContain('Kayıt Bulunamadı');
    expect(html).toContain('Filtreleri temizleyip tekrar deneyin.');
    expect(html).toContain('Filtreyi Sıfırla');
  });

  it('renders ErrorState as an accessible alert with retry action', () => {
    const html = renderToStaticMarkup(
      <ErrorState
        title="Bağlantı Hatası"
        message="Sunucu yanıt vermedi."
        onRetry={() => {}}
      />
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('Bağlantı Hatası');
    expect(html).toContain('Tekrar Dene');
  });

  it('renders skeleton placeholders safely', () => {
    const cardHtml = renderToStaticMarkup(<SkeletonCard lines={4} />);
    const tableHtml = renderToStaticMarkup(<SkeletonTableRows rows={3} cols={4} />);
    expect(cardHtml).toContain('animate-pulse');
    expect(tableHtml).toContain('grid-template-columns:repeat(4, minmax(0, 1fr))');
  });

  it('evaluates 5-rule password policy accurately', () => {
    const weak = evaluatePasswordRules('abc123');
    expect(weak.filter((r) => r.passed).length).toBe(2); // lower + digit

    const strong = evaluatePasswordRules('GebzeBelediyesi2026!');
    expect(strong.every((r) => r.passed)).toBe(true);
  });
});
