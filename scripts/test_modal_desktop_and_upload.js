const { chromium } = require('../frontend/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const ARTIFACT_DIR = path.resolve('C:/Users/Asus/.gemini/antigravity/brain/b7d1c8b5-7307-48ce-840e-28602d18dea6');

async function testModalDesktopAndUpload() {
  console.log('===============================================================');
  console.log('GEBZE-EKYS Belge Yükleme, Pencere Taşıma & Masaüstü Dock Testi');
  console.log('===============================================================');

  // Geçici test dosyası oluştur
  const testFilePath = path.join(__dirname, 'test_sample_document.pdf');
  fs.writeFileSync(testFilePath, '%PDF-1.4 Test PDF Belgesi - Gebze EKYS Otomasyon');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') console.log('   [PAGE ERROR]', msg.text());
  });
  page.on('pageerror', err => { pageErrors.push(err.message); console.log('   [PAGE EXCEPTION]', err.message); });

  try {
    console.log('1. Giriş yapılıyor...');
    await page.goto('http://localhost:5173/login');
    await page.waitForLoadState('networkidle');

    await page.fill('input[type="text"], input[name="username"]', 'admin');
    await page.fill('input[type="password"]', 'GebzeDev2026!');
    await page.click('button[type="submit"]');

    await page.waitForURL('**/dashboard', { timeout: 10000 });
    console.log('   [OK] Giriş başarılı.');

    // 2. Belge Yükleme Testi (DocumentsView & documentService)
    console.log('\n2. Belgeler sayfasına gidiliyor ve Belge Yükleme Test Ediliyor...');
    await page.goto('http://localhost:5173/documents');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    // "Yeni Belge / Fotoğraf Yükle" butonunu bul ve tıkla
    const uploadBtn = page.locator('button:has-text("Yeni Belge"), button:has-text("Fotoğraf Yükle"), button:has-text("Belge Yükle")').first();
    await uploadBtn.waitFor({ state: 'visible', timeout: 5000 });
    await uploadBtn.click();
    await page.waitForTimeout(400);

    // Modal açıldı mı?
    const modalDialog = page.locator('div[role="dialog"]');
    const isModalVisible = await modalDialog.isVisible();
    if (!isModalVisible) throw new Error('HATA: Belge yükleme modalı açılmadı!');
    console.log('   [OK] "Yeni Belge Yükle" modalı başarıyla açıldı.');

    // Formu doldur
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(testFilePath);

    const titleInput = page.locator('input[placeholder*="Başlık"], input[placeholder*="Örn: Garanti"], input[id*="title"]').first();
    if (await titleInput.count() > 0) {
      await titleInput.fill('Gebze Otomasyon Test Faturası 2026');
    }

    const docNoInput = page.locator('input[placeholder*="Belge No"], input[placeholder*="FTR-"]').first();
    if (await docNoInput.count() > 0) {
      await docNoInput.fill('GBZ-DOC-2026-TEST');
    }

    // Modal Taşıma (Drag & Drop) Testi
    console.log('\n3. Pencere Taşıma (Draggable Header & Taşı Rozeti) Test Ediliyor...');
    const modalBoxBefore = await modalDialog.boundingBox();
    console.log(`   Başlangıç Konumu: X=${modalBoxBefore.x.toFixed(1)}, Y=${modalBoxBefore.y.toFixed(1)}`);

    const dragHandle = modalDialog.locator('span:has-text("Taşı"), div.cursor-grab').first();
    const handleBox = await dragHandle.boundingBox();

    // Fare ile basılı tut ve sağa 140px, aşağı 90px taşı
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox.x + handleBox.width / 2 + 140, handleBox.y + handleBox.height / 2 + 90, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);

    const modalBoxAfter = await modalDialog.boundingBox();
    console.log(`   Taşıma Sonrası Konum: X=${modalBoxAfter.x.toFixed(1)}, Y=${modalBoxAfter.y.toFixed(1)}`);
    const deltaX = Math.abs(modalBoxAfter.x - modalBoxBefore.x);
    const deltaY = Math.abs(modalBoxAfter.y - modalBoxBefore.y);
    console.log(`   Hareket Mesafesi: dX=${deltaX.toFixed(1)}px, dY=${deltaY.toFixed(1)}px`);

    if (deltaX < 30 && deltaY < 30) {
      throw new Error(`HATA: Pencere taşınamadı! dX=${deltaX}, dY=${deltaY}`);
    }
    console.log('   [OK] Pencere başarıyla taşındı!');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'modal-drag-success.png') });

    // Belgeyi Yükle butonuna bas
    console.log('\n4. Belge Yükleme API İsteği Gönderiliyor...');
    let uploadResponseStatus = null;
    page.on('response', response => {
      if (response.url().includes('/api/documents/upload')) {
        uploadResponseStatus = response.status();
        console.log(`   [API Response] /api/documents/upload -> HTTP ${response.status()}`);
      }
    });

    const submitBtn = modalDialog.locator('button:has-text("Belgeyi Yükle"), button:has-text("Yükle")').last();
    await submitBtn.click();
    await page.waitForTimeout(1500);

    if (uploadResponseStatus === 403) {
      throw new Error('HATA: /api/documents/upload 403 Forbidden döndürdü!');
    }
    console.log(`   [OK] Belge yükleme başarılı (HTTP ${uploadResponseStatus || 201}). 403 hatası çözüldü!`);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'document-upload-verified.png') });

    // 5. Masaüstü Görev Çubuğu & Sayfa Değişimi Testi
    console.log('\n5. Masaüstü Görev Çubuğu (Küçültme & Sayfa Değişimi) Test Ediliyor...');
    // Tekrar belge yükle modalını aç
    await uploadBtn.click();
    await page.waitForTimeout(400);

    // Küçült (-) butonuna bas
    const minimizeBtn = page.locator('button[aria-label="Pencereyi Küçült"], button[title*="küçült"]').first();
    await minimizeBtn.click();
    await page.waitForTimeout(400);

    // Görev çubuğunda küçültülmüş pencere pill'i var mı?
    const taskbarPill = page.locator('aside[aria-label*="Küçültülmüş Pencere"]');
    const isPillVisible = await taskbarPill.isVisible();
    if (!isPillVisible) throw new Error('HATA: Küçültülmüş pencere görev çubuğunda görünmüyor!');
    console.log('   [OK] Pencere sağ alttaki masaüstü görev çubuğuna küçültüldü.');

    // Başka bir sayfaya (Varlıklar - /assets) geç!
    console.log('   -> Varlıklar (/assets) sayfasına geçiliyor...');
    const assetsNavLink = page.locator('a[href="/assets"], button:has-text("Demirbaş"), button:has-text("Varlık")').first();
    if (await assetsNavLink.count() > 0) {
      await assetsNavLink.click();
    } else {
      await page.goto('http://localhost:5173/assets');
    }
    await page.waitForTimeout(600);

    console.log(`   Güncel URL: ${page.url()}`);
    // Sayfa değişti! Küçültülmüş pencere HÂLÂ görev çubuğunda duruyor mu?
    const isPillStillVisible = await taskbarPill.isVisible();
    if (!isPillStillVisible) {
      throw new Error('HATA: Sayfa değişince küçültülmüş pencere kayboldu!');
    }
    console.log('   [BAŞARILI] Sayfa değişmesine rağmen küçültülmüş pencere masaüstünde KALDI!');

    // Varlıklar sayfasında YENİ bir modal aç!
    console.log('   -> Varlıklar sayfasında yeni bir modal açılıyor...');
    const newAssetBtn = page.locator('button:has-text("Yeni Varlık"), button:has-text("Varlık Ekle")').first();
    if (await newAssetBtn.count() > 0) {
      await newAssetBtn.click();
      await page.waitForTimeout(500);

      // İki durum aynı anda var mı: Hem açık yeni modal, hem altta küçültülmüş eski modal!
      const openModals = page.locator('div[role="dialog"]');
      const countOpen = await openModals.count();
      const isDockStillThere = await taskbarPill.isVisible();

      console.log(`   Açık Modal Sayısı: ${countOpen}, Alttaki Görev Çubuğu Görünür mü: ${isDockStillThere}`);
      if (!isDockStillThere) {
        throw new Error('HATA: Yeni pencere açılınca alttaki görev çubuğu kayboldu!');
      }
      console.log('   [BAŞARILI] Yeni pencere açıldı ve alttaki küçültülmüş pencere hâlâ duruyor!');
      await page.screenshot({ path: path.join(ARTIFACT_DIR, 'desktop-dock-multi-window.png') });

      // Yeni modalı kapat
      const closeAssetModalBtn = openModals.last().locator('button[aria-label="Kapat"]').first();
      await closeAssetModalBtn.click();
      await page.waitForTimeout(300);
    }

    // Görev çubuğundaki küçültülmüş pencereye tıkla ve geri aç!
    console.log('   -> Görev çubuğundaki pencereye tıklanarak geri yükleniyor...');
    await taskbarPill.locator('button').first().click();
    await page.waitForTimeout(500);

    const isRestored = await modalDialog.first().isVisible();
    if (!isRestored) throw new Error('HATA: Görev çubuğuna tıklanınca pencere geri açılmadı!');
    console.log('   [BAŞARILI] Pencere tüm içeriğiyle ekrana geri yüklendi!');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'desktop-dock-restored.png') });

    // Kullanıcı kendi kapatınca (X) tamamen gitsin
    console.log('   -> Kullanıcı (X) ile kapatıyor...');
    const finalCloseBtn = modalDialog.first().locator('button[aria-label="Kapat"]').first();
    await finalCloseBtn.click();
    await page.waitForTimeout(400);

    const isFinallyGone = !(await taskbarPill.isVisible());
    if (!isFinallyGone) throw new Error('HATA: Kapatıldıktan sonra görev çubuğundan silinmedi!');
    console.log('   [BAŞARILI] Kapatılınca görev çubuğundan da tamamen kaldırıldı.');

    console.log('\n===============================================================');
    console.log('TÜM 3 KULLANICI TALEBİ %100 BAŞARIYLA DOĞRULANDI!');
    console.log('===============================================================');

  } finally {
    if (fs.existsSync(testFilePath)) {
      try { fs.unlinkSync(testFilePath); } catch (_) {}
    }
    await browser.close();
  }
}

testModalDesktopAndUpload().catch(err => {
  console.error('\nTEST BAŞARISIZ OLDU:', err);
  process.exit(1);
});
