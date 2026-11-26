import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const ADMIN_PASSWORD = process.env.APP_ADMIN_PASSWORD || 'GebzeDev2026!';

test.describe('Belediye Kabul ve Uçtan Uca E2E Doğrulama', () => {

  async function loginAsAdmin(page: Page) {
    await page.goto('/login');
    const usernameInput = page.locator('#login-username');
    await usernameInput.waitFor({ state: 'visible', timeout: 10000 });
    await usernameInput.fill('admin');
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 15000 });
  }

  test('1. Oturum Açma ve Gösterge Paneli Erişimi', async ({ page }) => {
    await loginAsAdmin(page);
    await expect(page).toHaveURL(/.*dashboard.*/);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).toContain('GEBZE');
  });

  test('2. Varlık Listesi ve TMY/TİF Bilgisi Görüntüleme', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/assets');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(/Varlık/i);
  });

  test('3. Zimmet Yönetimi ve Tutanak Erişimi', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/assignments');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(/Zimmet/i);
  });

  test('4. Bakım ve CMMS İş Emirleri Yönetimi', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/maintenances');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(/Bakım|İş Emri/i);
  });

  test('5. Belediye Veri Kabul Karnesi (Readiness Scorecard) API Doğrulaması', async ({ page }) => {
    await loginAsAdmin(page);
    const result = await page.evaluate(async () => {
      const res = await fetch('/api/import/readiness-scorecard');
      const data = await res.json();
      return { status: res.status, data };
    });

    expect(result.status).toBe(200);
    expect(result.data).toHaveProperty('overallReadinessScore');
    expect(result.data).toHaveProperty('letterGrade');
    expect(result.data).toHaveProperty('totalAssets');
    expect(result.data.overallReadinessScore).toBeGreaterThanOrEqual(0);
  });
});
