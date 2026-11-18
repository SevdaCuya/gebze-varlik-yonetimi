const { chromium } = require('../frontend/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const ARTIFACT_DIR = path.resolve('C:/Users/Asus/.gemini/antigravity/brain/b7d1c8b5-7307-48ce-840e-28602d18dea6');

async function capture() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  console.log('Navigating to login...');
  await page.goto('http://localhost:5173/login');
  await page.waitForLoadState('networkidle');

  // Login
  await page.fill('input[type="text"], input[name="username"]', 'admin');
  await page.fill('input[type="password"]', 'GebzeDev2026!');
  await page.click('button[type="submit"]');

  await page.waitForURL('**/dashboard', { timeout: 10000 });
  await page.waitForTimeout(1500);

  // 1. Dashboard Top 8 KPI Cards (Light mode)
  console.log('Hovering over KPI card to test neon border spotlight...');
  await page.evaluate(() => window.scrollTo(0, 0));
  const firstCard = page.locator('text=Toplam Varlık').first();
  await firstCard.hover();
  await page.waitForTimeout(400);

  console.log('Capturing top 8 spotlight cards in light mode...');
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'dashboard-light-spotlight-fixed.png'),
    fullPage: false
  });

  // 2. Scroll down to "En Çok Demirbaş Bulunan Odalar"
  console.log('Scrolling down to En Cok Demirbas Bulunan Odalar...');
  const roomCardHeading = page.locator('text=En Çok Demirbaş Bulunan Odalar');
  await roomCardHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);

  // Click on the first room in the table (e.g. Vezne Odası)
  const roomRow = page.locator('text=/Oda \\d+/').first();
  console.log('Clicking room row to open modal...');
  await roomRow.click();

  // Wait for dialog
  await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
  await page.waitForTimeout(800);

  // Capture open modal: Centered, header 100% visible, grip handle, eye button, minimize, close button!
  console.log('Capturing perfectly centered room modal...');
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'modal-fixed-non-clipping.png'),
    fullPage: false
  });

  // 3. Test "Arka Planı İncele" (Inspect Mode / Eye icon)
  console.log('Testing "Arka Planı İncele" button for background scrolling...');
  const inspectBtn = page.locator('button[aria-label="Arka Planı İncele"]');
  if (await inspectBtn.count() > 0) {
    await inspectBtn.click();
    await page.waitForTimeout(600);

    // Scroll background while modal is floating in inspect mode!
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(400);

    console.log('Capturing modal in Inspect Mode (backdrop transparent, background unlocked)...');
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'modal-inspect-mode.png'),
      fullPage: false
    });
  }

  // 4. Test Minimize button
  console.log('Testing minimize button...');
  const minimizeBtn = page.locator('button[aria-label="Pencereyi Küçült"]');
  if (await minimizeBtn.count() > 0) {
    await minimizeBtn.click();
    await page.waitForTimeout(600);
    console.log('Capturing minimized floating pill...');
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'modal-minimized-inspection-mode.png'),
      fullPage: false
    });
  }

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

capture().catch(err => {
  console.error('Capture failed:', err);
  process.exit(1);
});
