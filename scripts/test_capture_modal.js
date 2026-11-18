const { chromium } = require('playwright');
const path = require('path');

const ARTIFACT_DIR = path.resolve('C:/Users/Asus/.gemini/antigravity/brain/b7d1c8b5-7307-48ce-840e-28602d18dea6');

async function test() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:5173/login');
  await page.fill('input[type="text"], input[name="username"]', 'admin');
  await page.fill('input[type="password"]', 'GebzeDev2026!');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard');
  await page.waitForTimeout(1000);

  // Top 8 KPI Cards screenshot
  console.log('Capturing top 8 cards...');
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'dashboard-light-spotlight-fixed.png') });

  // Scroll to En Çok Demirbaş Bulunan Odalar
  console.log('Scrolling to rooms table...');
  const card = page.locator('div:has-text("En Çok Demirbaş Bulunan Odalar")').last();
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);

  // Click on the room row inside that table
  const roomRow = page.locator('tbody tr.cursor-pointer').first();
  console.log('Found room rows:', await page.locator('tbody tr.cursor-pointer').count());
  await roomRow.click();
  await page.waitForTimeout(1000);

  // Modal open screenshot
  console.log('Capturing open modal...');
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'modal-fixed-non-clipping.png') });

  // Click minimize
  const minBtn = page.locator('button[aria-label="Pencereyi Küçült"]');
  await minBtn.click();
  await page.waitForTimeout(500);

  // Minimized screenshot
  console.log('Capturing minimized modal...');
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'modal-minimized-inspection-mode.png') });

  await browser.close();
  console.log('Done!');
}

test().catch(e => { console.error(e); process.exit(1); });
