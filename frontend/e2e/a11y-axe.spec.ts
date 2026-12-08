import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { setupMockApiRoutes } from './mockApi';

const USE_MOCK = process.env.A11Y_MOCK_API === '1' || process.env.E2E_MOCK_API === '1';
const ADMIN_PASSWORD = process.env.APP_ADMIN_PASSWORD || 'GebzeDev2026!';

const PROTECTED_ROUTES = [
  { name: 'Dashboard', path: '/dashboard', readySelector: 'h1' },
  { name: 'Assets', path: '/assets', readySelector: 'h1' },
  { name: 'Personnel', path: '/personnel', readySelector: 'h1' },
  { name: 'Assignments', path: '/assignments', readySelector: 'h1' },
  { name: 'Reports', path: '/reports', readySelector: 'h1' },
];

async function setThemeMode(page: import('@playwright/test').Page, mode: 'light' | 'dark') {
  await page.evaluate((m) => {
    localStorage.setItem('gebze_ekys_theme_preference', m);
    if (m === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, mode);
  await page.waitForTimeout(150);
}

async function assertNoSeriousOrCriticalA11yViolations(
  page: import('@playwright/test').Page,
  label: string
) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();

  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );

  expect(
    seriousOrCritical,
    `[${label}] ciddi/kritik WCAG 2.0 AA ihlalleri bulundu:\n${JSON.stringify(
      seriousOrCritical.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.slice(0, 3).map((n) => n.html),
      })),
      null,
      2
    )}`
  ).toEqual([]);
}

test.describe('WCAG 2.0 AA Erişilebilirlik Denetimi (@axe-core/playwright)', () => {
  test('Login ekranı açık ve koyu temada ciddi/kritik ihlal içermez', async ({ page }) => {
    if (USE_MOCK) {
      await setupMockApiRoutes(page, false);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await expect(page.locator('h1')).toContainText('Varlık Yönetim Sistemi');

    await setThemeMode(page, 'light');
    await assertNoSeriousOrCriticalA11yViolations(page, 'Login (Light)');

    await setThemeMode(page, 'dark');
    await assertNoSeriousOrCriticalA11yViolations(page, 'Login (Dark)');
  });

  test('Ana kurumsal modüller açık ve koyu temada WCAG 2.0 AA denetiminden geçer', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });

    if (USE_MOCK) {
      await setupMockApiRoutes(page, true);
      await page.goto('/dashboard');
    } else {
      await page.goto('/login');
      await page.locator('#login-username').fill('admin');
      await page.locator('#login-password').fill(ADMIN_PASSWORD);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL('**/dashboard');
    }

    for (const route of PROTECTED_ROUTES) {
      await page.goto(route.path);
      await expect(page.locator(route.readySelector).first()).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(250);

      await setThemeMode(page, 'light');
      await assertNoSeriousOrCriticalA11yViolations(page, `${route.name} (Light)`);

      await setThemeMode(page, 'dark');
      await assertNoSeriousOrCriticalA11yViolations(page, `${route.name} (Dark)`);
    }
  });
});
