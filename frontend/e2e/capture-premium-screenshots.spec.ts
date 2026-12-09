import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { setupMockApiRoutes } from './mockApi';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const USE_MOCK = process.env.E2E_MOCK_API === '1' || process.env.A11Y_MOCK_API === '1';
const ADMIN_PASSWORD = process.env.APP_ADMIN_PASSWORD || 'GebzeDev2026!';
const OUT_DIR = path.resolve(__dirname, '../../docs/ekran-goruntuleri');

async function applyTheme(page: Page, mode: 'light' | 'dark') {
  await page.evaluate(async (m) => {
    localStorage.setItem('gebze_ekys_theme_preference', m);
    if (m === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  }, mode);
  await page.waitForTimeout(350);
}

async function capture(page: Page, filename: string, mode: 'light' | 'dark') {
  await applyTheme(page, mode);
  await page.screenshot({
    path: path.join(OUT_DIR, filename),
    fullPage: false,
  });
}

test.describe('1920x1080 Premium UI Ekran Görüntüleri', () => {
  test('Açık ve koyu tema ekran görüntülerini docs/ekran-goruntuleri altına kaydeder', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await page.setViewportSize({ width: 1920, height: 1080 });

    if (USE_MOCK) {
      await setupMockApiRoutes(page, false);
    }

    // 1-2: Login (Light & Dark)
    await page.goto('/login');
    await expect(page.locator('h1')).toContainText('Varlık Yönetim Sistemi');
    await capture(page, '01-login-light.png', 'light');
    await capture(page, '02-login-dark.png', 'dark');

    // Login or authenticate mock
    if (USE_MOCK) {
      await page.locator('#login-username').fill('admin');
      await page.locator('#login-password').fill('demo');
      await page.locator('button[type="submit"]').click();
    } else {
      await page.locator('#login-username').fill('admin');
      await page.locator('#login-password').fill(ADMIN_PASSWORD);
      await page.locator('button[type="submit"]').click();
    }
    await page.waitForURL('**/dashboard');
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });

    // 3-4: Dashboard (Light & Dark)
    await capture(page, '03-dashboard-light.png', 'light');
    await capture(page, '04-dashboard-dark.png', 'dark');

    // 5-6: Assets (Light & Dark)
    await page.goto('/assets');
    await expect(page.locator('h1')).toContainText('Demirbaş');
    await page.waitForTimeout(300);
    await capture(page, '05-assets-light.png', 'light');
    await capture(page, '06-assets-dark.png', 'dark');

    // 7-8: Full-Page Asset Detail (/assets/101 in mock, first real asset ID in live mode)
    let detailAssetId = 101;
    if (!USE_MOCK) {
      const assetRes = await page.request.get('/api/assets?size=1');
      if (assetRes.ok()) {
        const assetData = (await assetRes.json()) as { items?: Array<{ id: number }> };
        if (assetData.items && assetData.items.length > 0) {
          detailAssetId = assetData.items[0].id;
        }
      }
    }
    await page.goto(`/assets/${detailAssetId}`);
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(300);
    await capture(page, '07-asset-detail-light.png', 'light');
    await capture(page, '08-asset-detail-dark.png', 'dark');

    // 9: Personnel (Light)
    await page.goto('/personnel');
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(300);
    await capture(page, '09-personnel-light.png', 'light');

    // 10: Audit Logs (Light)
    await page.goto('/audit');
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(300);
    await capture(page, '10-audit-logs-light.png', 'light');
  });
});
