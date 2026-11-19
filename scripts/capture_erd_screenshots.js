const path = require('path');
const fs = require('fs');

function resolveModule(name, relativePaths = []) {
  try {
    return require(name);
  } catch (err) {
    for (const rel of relativePaths) {
      try {
        const fullPath = path.resolve(__dirname, rel);
        return require(fullPath);
      } catch (e) { /* devam */ }
    }
    throw err;
  }
}

const playwright = resolveModule('playwright', [
  '../frontend/node_modules/playwright',
  './node_modules/playwright'
]);
const { chromium } = playwright;

const ARTIFACT_DIR = 'C:/Users/Asus/.gemini/antigravity/brain/b7d1c8b5-7307-48ce-840e-28602d18dea6';

async function capture() {
  console.log('Capturing screenshots of ER diagrams in interactive viewer...');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  const indexPath = path.resolve(__dirname, '../docs/erd/index.html');
  await page.goto('file:///' + indexPath.replace(/\\/g, '/'));
  await page.waitForTimeout(1000);

  const diagramIds = [
    'erd-full',
    'erd-varlik-ve-konum',
    'erd-zimmet-ve-personel',
    'erd-onay-ve-denetim',
    'erd-bakim-filo-stok-tasinmaz',
    'erd-sistem-ve-entegrasyon'
  ];

  for (const id of diagramIds) {
    console.log(`Switching to ${id}...`);
    await page.selectOption('#diagram-select', id);
    await page.waitForTimeout(800);
    // Click fit button
    await page.click('button:has-text("Sığdır")');
    await page.waitForTimeout(500);

    const artifactPath = path.join(ARTIFACT_DIR, `erd-viewer-${id}.png`);
    await page.screenshot({ path: artifactPath, fullPage: false });
    console.log(`Saved screenshot to ${artifactPath}`);
  }

  await browser.close();
  console.log('All screenshots captured successfully!');
}

capture().catch(err => {
  console.error('Error during capture:', err);
  process.exit(1);
});
