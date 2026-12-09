import { test, expect } from '@playwright/test';

const ADMIN_PASSWORD = process.env.APP_ADMIN_PASSWORD || 'GebzeDev2026!';

test.describe('v3 Masaüstü Pencere Kabuğu ve Etkileşim Doğrulaması', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/login');
    await page.locator('#login-username').fill('admin');
    await page.locator('#login-password').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 15_000 });
    await expect(page.locator('h1')).toContainText('Yönetici Gösterge Paneli');
  });

  test('1. Ana ekranlarda sayfa gövdesi kaymaz ve içerik tam genişlik doldurur', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    const routes = [
      { path: '/dashboard', heading: 'Yönetici Gösterge Paneli' },
      { path: '/assets', heading: 'Demirbaş ve Varlık Envanteri' },
      { path: '/personnel', heading: 'Personel Yönetimi' },
      { path: '/audit', heading: 'Sistem Denetim' },
    ];

    for (const r of routes) {
      await page.goto(r.path);
      await expect(page.locator('h1')).toContainText(r.heading);
      await page.waitForTimeout(200);
      const metrics = await page.evaluate(() => ({
        scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        mainWidth: document.getElementById('main-content')?.getBoundingClientRect().width ?? 0,
      }));
      expect(metrics.scrollHeight, `${r.path} body scrollHeight`).toBeLessThanOrEqual(metrics.innerHeight + 1);
      expect(metrics.scrollWidth, `${r.path} body scrollWidth`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.mainWidth).toBeGreaterThan(2000);
    }
  });

  test('2. Menü çubuğu klavye gezinmesi ve Hakkında diyalogu çalışır', async ({ page }) => {
    const menubar = page.locator('[role="menubar"]');
    await expect(menubar).toBeVisible();

    const fileBtn = menubar.locator('[role="menuitem"]', { hasText: 'Dosya' });
    await fileBtn.click();
    const fileMenu = page.locator('[role="menu"][aria-label="Dosya"]');
    await expect(fileMenu).toBeVisible();
    const fileMenuBox = await fileMenu.boundingBox();
    expect(fileMenuBox).not.toBeNull();
    const isTopmostAtLeftEdge = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return Boolean(el && el.closest('[role="menu"][aria-label="Dosya"]'));
    }, { x: fileMenuBox!.x + 12, y: fileMenuBox!.y + 12 });
    expect(isTopmostAtLeftEdge, 'Dosya menüsü Sidebar arkasında kalmamalı').toBe(true);
    await page.keyboard.press('Escape');

    await fileBtn.focus();
    await page.keyboard.press('ArrowRight');
    const editBtn = menubar.locator('[role="menuitem"]', { hasText: 'Düzen' });
    await expect(editBtn).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await expect(page.locator('[role="menu"][aria-label="Düzen"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="menu"][aria-label="Düzen"]')).not.toBeVisible();

    await menubar.locator('[role="menuitem"]', { hasText: 'Yardım' }).click();
    await page.locator('[role="menu"][aria-label="Yardım"] [role="menuitem"]', { hasText: 'Hakkında' }).click();
    await expect(page.locator('text=GEBZE-EKYS Masaüstü Kabuğu')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('3. Çoklu sekmeler açılır, geçilir, kapatılır ve yeniden yüklemede geri yüklenir', async ({ page }) => {
    await page.goto('/assets');
    await expect(page.locator('h1')).toContainText('Demirbaş');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15_000 });

    // İlk varlık satırına çift tıklayarak /assets/:id sekmesini aç
    await page.locator('table tbody tr').first().dblclick();
    await page.waitForURL(/\/assets\/\d+/, { timeout: 10_000 });
    await expect(page.locator('h1')).toBeVisible();

    const tablist = page.locator('nav[aria-label="Açık çalışma sekmeleri"]');
    await expect(tablist.locator('[data-workspace-tab="true"]')).toHaveCount(3);

    // Yeniden yüklemede kullanıcıya özel sekmelerin geri yüklenmesini doğrula
    await page.reload();
    await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    await expect(tablist.locator('[data-workspace-tab="true"]')).toHaveCount(3);

    // İlk sekmeye dönüp yeni sekmeyi kapat
    const closeBtn = tablist.locator('button[title="Sekmeyi Kapat"]').last();
    await closeBtn.click();
    await expect(tablist.locator('[data-workspace-tab="true"]')).toHaveCount(2);
  });

  test('4. Ana/Detay SplitPane boyutlandırma kalıcılığı ve Ctrl+\\ çalışır', async ({ page }) => {
    await page.goto('/assets');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15_000 });

    const separator = page.locator('[role="separator"][aria-label="Önizleme paneli genişliğini ayarla"]');
    await expect(separator).toBeVisible();
    const initialVal = Number(await separator.getAttribute('aria-valuenow'));

    await separator.focus();
    await page.keyboard.press('Shift+ArrowLeft');
    const updatedVal = Number(await separator.getAttribute('aria-valuenow'));
    expect(updatedVal).toBeGreaterThan(initialVal);

    await page.reload();
    await expect(separator).toBeVisible({ timeout: 15_000 });
    const reloadedVal = Number(await separator.getAttribute('aria-valuenow'));
    expect(reloadedVal).toBe(updatedVal);

    // Ctrl+\ ile önizleme panelini gizle / göster
    await page.keyboard.press('Control+Backslash');
    await expect(separator).not.toBeVisible();
    await page.keyboard.press('Control+Backslash');
    await expect(separator).toBeVisible();
  });

  test('5. Sağ tık bağlam menüsü, Ctrl/Shift çoklu seçim ve klavye F5 yenileme çalışır', async ({ page }) => {
    await page.goto('/assets');
    const rows = page.locator('table tbody tr');
    await expect(rows.first()).toBeVisible({ timeout: 15_000 });

    // Sağ tık bağlam menüsü
    await rows.first().click({ button: 'right' });
    const ctxMenu = page.locator('[role="menu"][aria-label="Bağlam menüsü"]');
    await expect(ctxMenu).toBeVisible();
    await expect(ctxMenu).toContainText('Aç (Tam Sayfa Detay)');
    await expect(ctxMenu).toContainText('Varlık Kodunu Kopyala');
    await page.keyboard.press('Escape');
    await expect(ctxMenu).not.toBeVisible();

    // Ctrl+Tık & Shift+Tık çoklu seçim ve durum çubuğu sayacı
    await rows.nth(0).click();
    await rows.nth(2).click({ modifiers: ['Shift'] });
    await expect(page.locator('[data-testid="statusbar-selected-count"]')).toContainText('3 seçili');

    // Ok tuşu ile satır gezintisi
    const tableScroll = page.locator('[aria-label="assets veri tablosu"]');
    await tableScroll.focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('table tbody tr[data-active-row="true"]')).toHaveCount(1);

    // F5 sayfa tam yenilemesi olmadan veriyi tazelemeli (window işareti korunur)
    await page.evaluate(() => {
      (window as unknown as { __spaNoReloadMarker?: string }).__spaNoReloadMarker = 'ALIVE';
    });
    await page.keyboard.press('F5');
    await page.waitForTimeout(300);
    const marker = await page.evaluate(
      () => (window as unknown as { __spaNoReloadMarker?: string }).__spaNoReloadMarker
    );
    expect(marker).toBe('ALIVE');
  });

  test('6. PWA manifest.webmanifest ve yerel PNG ikonları 200 döner', async ({ page }) => {
    const manifestRes = await page.request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      display: string;
      display_override: string[];
      icons: Array<{ src: string }>;
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.display_override).toContain('window-controls-overlay');

    const icon192 = await page.request.get('/icon-192.png');
    const icon512 = await page.request.get('/icon-512.png');
    expect(icon192.status()).toBe(200);
    expect(icon512.status()).toBe(200);
  });

  test('7. Dashboard analitik kartlarında hover sırasında satırlar dikeyde kaymaz', async ({ page }) => {
    const lifecycleRows = page.locator('[data-testid="lifecycle-dist-row"]');
    await expect(lifecycleRows.nth(1)).toBeVisible({ timeout: 15_000 });
    const before1 = await lifecycleRows.nth(0).boundingBox();
    const before2 = await lifecycleRows.nth(1).boundingBox();
    await lifecycleRows.nth(0).hover();
    await page.waitForTimeout(100);
    const after1 = await lifecycleRows.nth(0).boundingBox();
    const after2 = await lifecycleRows.nth(1).boundingBox();

    expect(Math.abs((after1?.y ?? 0) - (before1?.y ?? 0))).toBeLessThanOrEqual(0.5);
    expect(Math.abs((after2?.y ?? 0) - (before2?.y ?? 0))).toBeLessThanOrEqual(0.5);

    const trendRows = page.locator('[data-testid="trend-dist-row"]');
    if ((await trendRows.count()) > 1) {
      const tBefore = await trendRows.nth(1).boundingBox();
      await trendRows.nth(0).hover();
      await page.waitForTimeout(100);
      const tAfter = await trendRows.nth(1).boundingBox();
      expect(Math.abs((tAfter?.y ?? 0) - (tBefore?.y ?? 0))).toBeLessThanOrEqual(0.5);
    }
  });
});
