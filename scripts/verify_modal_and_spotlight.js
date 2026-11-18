const { chromium } = require('playwright');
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

  // Click on the first room in the table (e.g. Oda 101 or whichever room has demirbaş)
  const roomRow = page.locator('tr:has-text("Oda")').first();
  console.log('Clicking room row to open modal...');
  await roomRow.click();
  await page.waitForTimeout(1000);

  // Capture open modal: Header is pinned at top, grip handle visible, minimize button visible, fully legible!
  console.log('Capturing open room modal...');
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'modal-fixed-non-clipping.png'),
    fullPage: false
  });

  // 3. Click Minimize button to test Background Inspection Mode
  console.log('Testing minimize button for background inspection...');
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

  // 4. Real Estates view
  console.log('Navigating to real-estates...');
  await page.goto('http://localhost:5173/real-estates');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'real-estates-takbis-countdown.png'),
    fullPage: false
  });

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

capture().catch(err => {
  console.error('Capture failed:', err);
  process.exit(1);
});
