import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { setupMockApiRoutes } from './mockApi';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const USE_MOCK = process.env.E2E_MOCK_API === '1' || process.env.A11Y_MOCK_API === '1';
const ADMIN_PASSWORD = process.env.APP_ADMIN_PASSWORD || 'GebzeDev2026!';
const OUT_ROOT = path.resolve(__dirname, '../../docs/ekran-goruntuleri/v3');

const VIEWPORTS = [
  { label: '1366x768', width: 1366, height: 768 },
  { label: '1920x1080', width: 1920, height: 1080 },
  { label: '2560x1440', width: 2560, height: 1440 },
] as const;

async function applyTheme(page: Page, mode: 'light' | 'dark') {
  await page.evaluate(async (m) => {
    localStorage.setItem('gebze_ekys_theme', m);
    localStorage.setItem('gebze_ekys_theme_preference', m);
    if (m === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  }, mode);
  await page.waitForTimeout(250);
}

async function assertNoOverflowAndNoBodyScroll(page: Page, contextLabel: string) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
    innerHeight: window.innerHeight,
  }));
  expect(
    dims.scrollWidth,
    `[${contextLabel}] yatay taşma saptandı (scrollWidth=${dims.scrollWidth}, innerWidth=${dims.innerWidth})`
  ).toBeLessThanOrEqual(dims.innerWidth + 1);
  expect(
    dims.scrollHeight,
    `[${contextLabel}] sayfa gövdesi kayması saptandı (scrollHeight=${dims.scrollHeight}, innerHeight=${dims.innerHeight})`
  ).toBeLessThanOrEqual(dims.innerHeight + 1);
}

async function capture(
  page: Page,
  vpLabel: string,
  filename: string,
  mode: 'light' | 'dark'
) {
  await applyTheme(page, mode);
  await assertNoOverflowAndNoBodyScroll(page, `${vpLabel} / ${filename}`);
  const dir = path.join(OUT_ROOT, vpLabel);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, filename),
    fullPage: false,
  });
}

test.describe('v3 Masaüstü Kabuğu Ekran Görüntüleri & Kayma Kontrolü', () => {
  test('1366x768, 1920x1080 ve 2560x1440 açık/koyu görüntüleri üretir', async ({ page }) => {
    test.setTimeout(150_000);

    if (USE_MOCK) {
      await setupMockApiRoutes(page, false);
    }

    // 1) Oturum öncesi Login ekranları
    await page.goto('/login');
    await expect(page.locator('h1')).toContainText('Varlık Yönetim Sistemi');
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await capture(page, vp.label, 'login-light.png', 'light');
      await capture(page, vp.label, 'login-dark.png', 'dark');
    }

    // 2) Güvenli oturum aç
    await applyTheme(page, 'light');
    await page.locator('#login-username').fill('admin');
    await page.locator('#login-password').fill(USE_MOCK ? 'demo' : ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 15_000 });
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });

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

    // 3) 3 çözünürlük x 5 korumalı görünüm x açık/koyu
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Dashboard
      await page.goto('/dashboard');
      await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(250);
      await capture(page, vp.label, 'dashboard-light.png', 'light');
      await capture(page, vp.label, 'dashboard-dark.png', 'dark');

      // Assets (1920/2560'da önizleme paneli açık görünüm)
      await page.goto('/assets');
      await expect(page.locator('h1')).toContainText('Demirbaş');
      await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15_000 });
      if (vp.width >= 1920) {
        await page.locator('table tbody tr').first().click();
      }
      await page.waitForTimeout(250);
      await capture(page, vp.label, 'assets-light.png', 'light');
      await capture(page, vp.label, 'assets-dark.png', 'dark');

      // Asset Detail
      await page.goto(`/assets/${detailAssetId}`);
      await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(250);
      await capture(page, vp.label, 'asset-detail-light.png', 'light');
      await capture(page, vp.label, 'asset-detail-dark.png', 'dark');

      // Personnel
      await page.goto('/personnel');
      await expect(page.locator('h1')).toContainText('Personel');
      await page.waitForTimeout(250);
      await capture(page, vp.label, 'personnel-light.png', 'light');
      await capture(page, vp.label, 'personnel-dark.png', 'dark');

      // Audit Logs
      await page.goto('/audit');
      await expect(page.locator('h1')).toContainText('Denetim');
      await page.waitForTimeout(250);
      await capture(page, vp.label, 'audit-logs-light.png', 'light');
      await capture(page, vp.label, 'audit-logs-dark.png', 'dark');
    }
  });
});
