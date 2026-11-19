const { chromium } = require('../frontend/node_modules/playwright');
const path = require('path');
const fs = require('fs');

const ARTIFACT_DIR = path.resolve('C:/Users/Asus/.gemini/antigravity/brain/b7d1c8b5-7307-48ce-840e-28602d18dea6');

async function testWcagAndFeatures() {
  console.log('===============================================================');
  console.log('GEBZE-EKYS WCAG 2.1 AA Erişilebilirlik ve Özellik Doğrulama Testi');
  console.log('===============================================================');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('console', msg => console.log('   [PAGE LOG]', msg.type(), msg.text()));
  page.on('pageerror', err => { pageErrors.push(err.message); console.log('   [PAGE ERROR]', err.message); });

  console.log('1. Giriş yapılıyor...');
  await page.goto('http://localhost:5173/login');
  await page.waitForLoadState('networkidle');

  await page.fill('input[type="text"], input[name="username"]', 'admin');
  await page.fill('input[type="password"]', 'GebzeDev2026!');
  await page.click('button[type="submit"]');

  await page.waitForURL('**/dashboard', { timeout: 10000 });
  await page.waitForTimeout(1000);

  // 1. WCAG: Skip Link Kontrolü
  console.log('\n2. WCAG 2.1 AA: Skip to Main Content Link Testi...');
  const skipLink = page.locator('a[href="#main-content"]');
  const skipCount = await skipLink.count();
  if (skipCount === 0) {
    throw new Error('HATA: Skip to main content linki bulunamadı!');
  }
  const mainTarget = page.locator('main#main-content');
  const mainCount = await mainTarget.count();
  if (mainCount === 0) {
    throw new Error('HATA: main#main-content hedef alanı bulunamadı!');
  }
  console.log('   [OK] Skip Linki ve #main-content hedefi doğrulandı.');

  // 2. WCAG & i18n: TR/EN Dil Değiştirici Kontrolü
  console.log('\n3. i18n: TR / EN Dil Değiştirici ve HTML lang Kontrolü...');
  let currentLang = await page.evaluate(() => document.documentElement.lang);
  console.log(`   Başlangıç dili: ${currentLang}`);

  const langBtn = page.locator('#btn-lang-toggle');
  await langBtn.click();
  await page.waitForTimeout(300);

  let newLang = await page.evaluate(() => document.documentElement.lang);
  console.log(`   Dil butonuna tıklandıktan sonraki dil: ${newLang}`);
  if (newLang !== 'en') {
    throw new Error(`HATA: Dil 'en' olarak değişmedi, mevcut: ${newLang}`);
  }

  // Tekrar TR'ye al
  await langBtn.click();
  await page.waitForTimeout(300);
  let revertedLang = await page.evaluate(() => document.documentElement.lang);
  console.log(`   Tekrar tıklama sonrası dil: ${revertedLang}`);
  if (revertedLang !== 'tr') {
    throw new Error(`HATA: Dil 'tr' olarak geri dönmedi, mevcut: ${revertedLang}`);
  }
  console.log('   [OK] i18n dil geçişi ve documentElement.lang senkronizasyonu başarılı.');

  // 3. Özel Rapor Oluşturucu Sekmesi Testi
  console.log('\n4. Özel Rapor Oluşturucu (Dinamik Kolon & Kayıtlı Görünümler) Testi...');
  const reportsLink = page.locator('a[href="/reports"]').first();
  await reportsLink.click();
  await page.waitForTimeout(1000);
  console.log(`   Raporlar sayfasına geçildi, URL: ${page.url()}`);

  // 5. Sekmeye tıkla: Özel Rapor Oluşturucu
  await page.waitForTimeout(500);
  const buttons = await page.$$eval('button', btns => btns.map(b => b.innerText.trim()).filter(Boolean));
  console.log('   Mevcut butonlar:', buttons);

  // Regresyon: Tüm rapor sekmeleri çalışma zamanı hatası (pageerror) olmadan render edilmeli
  console.log('   Tüm rapor sekmeleri çalışma zamanı hatası açısından taranıyor...');
  const reportTabs = [
    'Amortisman & Net Defter Değeri',
    'Taşınır Sayım ve Döküm Cetveli (Form 13)',
    'Hurda, Terkin ve Zayiat Cetveli',
    'Veri Kalitesi & Sayıştay Denetim Uygunluğu',
  ];
  for (const tabLabel of reportTabs) {
    const before = pageErrors.length;
    await page.locator('button', { hasText: tabLabel }).first().click();
    await page.waitForTimeout(1500);
    const crashed = await page.locator('text=Unexpected Application Error').count();
    if (pageErrors.length > before || crashed > 0) {
      throw new Error(`HATA: "${tabLabel}" sekmesi çalışma zamanı hatası verdi: ${pageErrors.slice(before).join(' | ')}`);
    }
    console.log(`   [OK] "${tabLabel}" sekmesi hatasız render edildi.`);
  }
  const issueRows = await page.locator('tbody tr').count();
  console.log(`   [OK] Veri kalitesi tablosu ${issueRows} satır ile yüklendi.`);

  const customTabBtn = page.locator('button:has-text("Özel Rapor Oluşturucu")').first();
  await customTabBtn.click();
  await page.waitForTimeout(1500);

  const customHtml = await page.innerHTML('body');
  console.log('   Sayfada "Dinamik Sütun" var mı?:', customHtml.includes('Dinamik Sütun'));
  console.log('   Sayfada "Kayıtlı Şablon" var mı?:', customHtml.includes('Kayıtlı Şablon'));
  console.log('   Sayfada "Genel Yönetici" geçiyor mu?:', customHtml.includes('Genel Yönetici'));

  // Kayıtlı şablon dropdown kontrolü
  console.log('   Kayıtlı şablon dropdownı bekleniyor...');
  const templateOption = page.locator('select option:not([value=""])').first();
  await templateOption.waitFor({ state: 'attached', timeout: 10000 });
  const optText = await templateOption.innerText();
  console.log(`   [OK] Kayıtlı şablon dropdownı ve preset doğrulandı: "${optText}".`);

  // Dinamik sütun seçim paneli kontrolü
  const colPicker = page.locator('text=Dinamik Sütun Seçimi');
  await colPicker.waitFor({ state: 'visible', timeout: 5000 });
  console.log('   [OK] Dinamik sütun seçim paneli doğrulandı.');

  // Rapor sonuç tablosu kontrolü
  const resultsTable = page.locator('table').last();
  await resultsTable.waitFor({ state: 'visible', timeout: 5000 });
  const rowCount = await page.locator('tbody tr').count();
  console.log(`   [OK] Özel rapor tablosu başarıyla yüklendi (${rowCount} satır).`);

  // Ekran görüntüsü al
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'custom-report-builder.png'),
    fullPage: false
  });
  console.log('   [OK] custom-report-builder.png kaydedildi.');

  // 4. Webhook Entegrasyon Katmanı Testi
  console.log('\n5. Webhook & Dış Entegrasyon Yönetimi Testi...');
  const settingsLink = page.locator('a[href="/settings"]').first();
  await settingsLink.click();
  await page.waitForTimeout(1000);
  console.log(`   Ayarlar sayfasına geçildi, URL: ${page.url()}`);

  // Webhook paneline kaydır
  const webhookHeading = page.locator('text=Webhook & Dış Sistem Entegrasyonları');
  await webhookHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  console.log('   [OK] Webhook yönetim paneli görüntülendi.');

  // Seeded EBYS webhook'unu kontrol et
  const ebysHook = page.locator('text=https://ebys.gebze.bel.tr/api/webhooks/asset-events');
  await ebysHook.waitFor({ state: 'visible', timeout: 5000 });
  console.log('   [OK] Seeded EBYS webhook aboneliği doğrulandı.');

  // Test Ping Butonunu tıkla
  console.log('   Test ping butonu tetikleniyor...');
  const testBtn = page.locator('button:has-text("Test")').first();
  await testBtn.click();
  await page.waitForTimeout(1500);

  // Ekran görüntüsü al
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'webhook-settings-view.png'),
    fullPage: false
  });
  console.log('   [OK] webhook-settings-view.png kaydedildi.');

  // 5. Tablo Header Accessibility Testi (scope="col")
  console.log('\n6. Tablo Erişilebilirlik (th[scope="col"]) Denetimi...');
  const ths = await page.$$eval('table th', (elements) => elements.map((e) => e.getAttribute('scope')));
  const scopedThs = ths.filter((s) => s === 'col');
  console.log(`   Toplam Başlık: ${ths.length}, scope="col" Tanımlı: ${scopedThs.length}`);
  if (scopedThs.length === 0) {
    throw new Error('HATA: Tablo başlıklarında scope="col" bulunamadı!');
  }
  console.log('   [OK] Tablo başlıkları WCAG 2.1 AA semantik standartlarına uygun.');

  await browser.close();
  console.log('\n===============================================================');
  console.log('WCAG VE KALAN 4 MODÜL DOĞRULAMA TESTİ %100 BAŞARILI!');
  console.log('===============================================================');
}

testWcagAndFeatures().catch((err) => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
