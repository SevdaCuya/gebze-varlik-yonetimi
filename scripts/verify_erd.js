/**
 * Gebze Belediyesi Varlık Yönetim Sistemi
 * ER Diyagramı Otomatik Doğrulama Betiği
 * 
 * Çalıştırma:
 *   node scripts/verify_erd.js
 *   npm --prefix scripts run erd:verify
 */

const fs = require('fs');
const path = require('path');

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

const oracledb = resolveModule('oracledb', ['./node_modules/oracledb']);

function getDbConfig() {
  const envPath = path.resolve(__dirname, '../.env');
  const env = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
      }
    }
  }
  return {
    user: process.env.DB_USER || env.DB_USER || 'varlik_app',
    password: process.env.DB_PASSWORD || env.DB_PASSWORD || 'GebzeVarlik2026',
    connectString: `${process.env.DB_HOST || env.DB_HOST || 'localhost'}:${process.env.DB_PORT || env.DB_PORT || '1521'}/${process.env.DB_SERVICE || env.DB_SERVICE || 'FREEPDB1'}`
  };
}

async function verify() {
  console.log('===========================================================');
  console.log('Gebze Belediyesi Varlık Yönetimi - ER Diyagram Doğrulama');
  console.log('===========================================================\n');

  const erdDir = path.resolve(__dirname, '../docs/erd');
  let hasErrors = false;

  // 1. Veritabanı sorguları
  console.log('[1/4] Oracle veritabanından şema bilgileri çekiliyor...');
  const cfg = getDbConfig();
  const conn = await oracledb.getConnection(cfg);

  // Tablolar
  const tRes = await conn.execute(
    "SELECT table_name FROM user_tables WHERE UPPER(table_name) != 'FLYWAY_SCHEMA_HISTORY' ORDER BY table_name"
  );
  const dbTables = tRes.rows.map(r => r[0]);

  // Tablo bazında sütunlar
  const cRes = await conn.execute(`
    SELECT table_name, column_name
    FROM user_tab_columns
    WHERE UPPER(table_name) != 'FLYWAY_SCHEMA_HISTORY'
    ORDER BY table_name, column_id
  `);
  const dbColumnsByTable = {};
  for (const [t, c] of cRes.rows) {
    if (!dbColumnsByTable[t]) dbColumnsByTable[t] = [];
    dbColumnsByTable[t].push(c);
  }

  // FK kısıtları
  const fkRes = await conn.execute(`
    SELECT uc.constraint_name, uc.table_name, ucc.column_name, ruc.table_name AS r_table_name, rucc.column_name AS r_column_name
    FROM user_constraints uc
    JOIN user_cons_columns ucc ON uc.constraint_name = ucc.constraint_name
    JOIN user_constraints ruc ON uc.r_constraint_name = ruc.constraint_name
    JOIN user_cons_columns rucc ON ruc.constraint_name = rucc.constraint_name AND ucc.position = rucc.position
    WHERE uc.constraint_type = 'R' AND UPPER(uc.table_name) != 'FLYWAY_SCHEMA_HISTORY'
  `);
  const dbFkCount = fkRes.rows.length;
  await conn.close();

  console.log(`      DB Domain Tablo Sayısı : ${dbTables.length}`);
  console.log(`      DB Toplam Sütun Sayısı : ${cRes.rows.length}`);
  console.log(`      DB Gerçek FK Sayısı   : ${dbFkCount}\n`);

  // 2. erd-full.mmd ayrıştırması
  console.log('[2/4] docs/erd/erd-full.mmd şeması doğrulanıyor...');
  const mmdPath = path.resolve(erdDir, 'erd-full.mmd');
  if (!fs.existsSync(mmdPath)) {
    console.error('      [HATA] erd-full.mmd dosyası bulunamadı!');
    process.exit(1);
  }

  const mmdContent = fs.readFileSync(mmdPath, 'utf8');

  // MMD içindeki tabloları ve sütunları ayrıştır
  const mmdTables = [];
  const mmdColumnsByTable = {};
  const tableBlockRegex = /([A-Z0-9_]+)\s*\{([^}]+)\}/g;
  let match;
  while ((match = tableBlockRegex.exec(mmdContent)) !== null) {
    const tableName = match[1];
    const body = match[2];
    mmdTables.push(tableName);
    const cols = [];
    for (const line of body.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      // FORMAT: TYPE COLUMN_NAME [KEYS] ["COMMENT"]
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        cols.push(parts[1]);
      }
    }
    mmdColumnsByTable[tableName] = cols;
  }

  // 2a. Tablo sayısı kontrolü
  console.log(`      MMD Tablo Sayısı: ${mmdTables.length} (Beklenen: 26)`);
  if (mmdTables.length !== 26 || dbTables.length !== 26) {
    console.error(`      [HATA] Tablo sayısı uyuşmuyor: DB=${dbTables.length}, MMD=${mmdTables.length}`);
    hasErrors = true;
  } else {
    console.log('      ✓ Tablo sayısı birebir örtüşüyor (26/26).');
  }

  // 2b. Tablo bazında sütun karşılaştırması
  let colMismatchCount = 0;
  for (const t of dbTables) {
    const dbCols = dbColumnsByTable[t] || [];
    const mmdCols = mmdColumnsByTable[t] || [];
    if (dbCols.length !== mmdCols.length) {
      console.error(`      [HATA] ${t} sütun sayısı uyuşmuyor: DB=${dbCols.length}, MMD=${mmdCols.length}`);
      colMismatchCount++;
      hasErrors = true;
    }
  }
  if (colMismatchCount === 0) {
    console.log(`      ✓ 26 tablonun tamamında sütun sayıları DB ile %100 eşleşti.`);
  }

  // 2c. Düz çizgi (Gerçek FK) sayısı kontrolü
  // Parent ||--o{ Child
  const solidLines = (mmdContent.match(/\|\|--o\{/g) || []).length;
  console.log(`      MMD Düz Çizgi Sayısı (||--o{): ${solidLines} (Beklenen: 39)`);
  if (solidLines !== dbFkCount || solidLines !== 39) {
    console.error(`      [HATA] Gerçek FK sayısı uyuşmuyor: DB=${dbFkCount}, MMD=${solidLines}`);
    hasErrors = true;
  } else {
    console.log('      ✓ Gerçek FK kısıtları sayısı birebir örtüşüyor (39/39).');
  }

  // 2d. Kesikli çizgi (Mantıksal İlişki) kontrolü
  const dottedLines = (mmdContent.match(/\|o\.\.o\{/g) || []).length;
  console.log(`      MMD Kesikli Çizgi Sayısı (|o..o{): ${dottedLines} adet`);
  if (dottedLines !== 8) {
    console.warn(`      [UYARI] Mantıksal ilişki sayısı beklenen 8 adetten farklı: ${dottedLines}`);
  } else {
    console.log('      ✓ Mantıksal ilişkiler kütüğüyle örtüşüyor (8 adet).');
  }
  console.log('');

  // 3. Dosya varlık kontrolü (24 çıktı dosyası)
  console.log('[3/4] Üretilen tüm dosya formatlarının varlık kontrolü yapılıyor...');
  const diagramIds = [
    'erd-full',
    'erd-varlik-ve-konum',
    'erd-zimmet-ve-personel',
    'erd-onay-ve-denetim',
    'erd-bakim-filo-stok-tasinmaz',
    'erd-sistem-ve-entegrasyon'
  ];

  let missingFiles = 0;
  for (const id of diagramIds) {
    for (const ext of ['.mmd', '.svg', '.pdf', '.png']) {
      const fPath = path.resolve(erdDir, `${id}${ext}`);
      if (!fs.existsSync(fPath) || fs.statSync(fPath).size === 0) {
        console.error(`      [HATA] Eksik veya boş dosya: ${id}${ext}`);
        missingFiles++;
        hasErrors = true;
      }
    }
  }

  if (missingFiles === 0) {
    console.log(`      ✓ 6 diyagramın 24 çıktı dosyası (.mmd, .svg, .pdf, .png) eksiksiz mevcut.`);
  }

  // 4. Çevrimdışı görüntüleyici ve dokümantasyon kontrolü
  console.log('\n[4/4] Çevrimdışı HTML görüntüleyici ve README kontrol ediliyor...');
  const indexHtmlPath = path.resolve(erdDir, 'index.html');
  const vendorJsPath = path.resolve(erdDir, 'vendor/svg-pan-zoom.min.js');
  const readmePath = path.resolve(erdDir, 'README.md');

  if (!fs.existsSync(indexHtmlPath)) {
    console.error('      [HATA] docs/erd/index.html bulunamadı!');
    hasErrors = true;
  } else {
    const indexContent = fs.readFileSync(indexHtmlPath, 'utf8');
    const hasExternalResources = /<(script|link)[^>]*(src|href)=["']https?:\/\//i.test(indexContent);
    if (hasExternalResources) {
      console.error('      [HATA] index.html içinde harici CDN/HTTP bağlantısı tespit edildi! Tam çevrimdışı olmalıdır.');
      hasErrors = true;
    } else {
      console.log('      ✓ docs/erd/index.html mevcut ve harici bağımlılığı yok (%100 çevrimdışı).');
    }
  }

  if (!fs.existsSync(vendorJsPath) || fs.statSync(vendorJsPath).size < 1000) {
    console.error('      [HATA] docs/erd/vendor/svg-pan-zoom.min.js eksik veya geçersiz!');
    hasErrors = true;
  } else {
    console.log('      ✓ docs/erd/vendor/svg-pan-zoom.min.js yerel olarak mevcut.');
  }

  if (!fs.existsSync(readmePath)) {
    console.error('      [HATA] docs/erd/README.md bulunamadı!');
    hasErrors = true;
  } else {
    console.log('      ✓ docs/erd/README.md mevcut.');
  }

  console.log('\n===========================================================');
  if (hasErrors) {
    console.error('DOĞRULAMA BAŞARISIZ! Bazı ölçütler karşılanamadı.');
    console.log('===========================================================');
    process.exit(1);
  } else {
    console.log('TÜM DOĞRULAMALAR BAŞARIYLA GEÇTİ! (26 Tablo, 39 FK, 24 Dosya, No CDN)');
    console.log('===========================================================');
  }
}

verify().catch(err => {
  console.error('Doğrulama sırasında beklenmeyen hata:', err);
  process.exit(1);
});
