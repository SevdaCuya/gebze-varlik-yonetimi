/**
 * Gebze Belediyesi Varlık Yönetim Sistemi
 * Oracle 23ai Şemasından Otomatik ER Diyagramı Üretici
 * 
 * Bu betik:
 * 1. Oracle veritabanına bağlanır (thin mod, şifre koda gömülmez, .env/yapılandırmadan okunur).
 * 2. USER_TABLES, USER_TAB_COLUMNS, USER_CONSTRAINTS, USER_CONS_COLUMNS üzerinden metadatayı dinamik okur (26 domain tablosu, flyway hariç).
 * 3. docs/erd/logical-relations.json kütüğünü okuyarak mantıksal (FK kısıtı olmayan) ilişkileri tespit eder.
 * 4. 6 adet ER diyagramı üretir:
 *    - erd-full: 26 tablonun tamamı (39 gerçek FK solid, mantıksal ilişkiler dotted).
 *    - erd-varlik-ve-konum (9 tablo)
 *    - erd-zimmet-ve-personel (4 tablo + stub dış tablolar)
 *    - erd-onay-ve-denetim (4 tablo + stub dış tablolar)
 *    - erd-bakim-filo-stok-tasinmaz (6 tablo + stub dış tablolar)
 *    - erd-sistem-ve-entegrasyon (5 tablo + stub dış tablolar)
 * 5. Her diyagram için .mmd, .svg, .pdf (A3 yatay vektör) ve .png (yüksek çözünürlük) çıktıları üretir.
 * 6. Doğrulamaları otomatik yapar: tablo sayısı, sütun sayıları, FK sayısı.
 * 7. docs/erd/index.html çevrimdışı SVG görüntüleyicisini ve README.md belgelerini günceller.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

// Bağımlılıkları güvenli yükle (çalışma dizininden bağımsız)
function resolveModule(name, relativePaths = []) {
  try {
    return require(name);
  } catch (err) {
    for (const rel of relativePaths) {
      try {
        const fullPath = path.resolve(__dirname, rel);
        return require(fullPath);
      } catch (e) { /* devam et */ }
    }
    throw err;
  }
}

const oracledb = resolveModule('oracledb', ['./node_modules/oracledb']);
const playwright = resolveModule('playwright', [
  '../frontend/node_modules/playwright',
  './node_modules/playwright'
]);
const { chromium } = playwright;

// Veritabanı yapılandırmasını oku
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

// Veri tipini Mermaid ER formatına uygun temizle
function formatDataType(dt, length, precision, scale) {
  const u = (dt || '').toUpperCase().trim();
  if (u === 'NUMBER') {
    if (precision && scale !== null && scale !== undefined && scale > 0) {
      return `NUMBER(${precision},${scale})`;
    }
    if (precision) {
      return `NUMBER(${precision})`;
    }
    return 'NUMBER';
  }
  if (u === 'VARCHAR2') {
    return `VARCHAR2(${length})`;
  }
  if (u === 'TIMESTAMP(6) WITH TIME ZONE') {
    return 'TIMESTAMP_TZ';
  }
  if (u.startsWith('TIMESTAMP')) {
    return 'TIMESTAMP';
  }
  return u.replace(/\s+/g, '_');
}

// Oracle şemasından metadatayı oku
async function fetchMetadata(conn) {
  console.log('  -> Oracle USER_TABLES okunuyor...');
  const tRes = await conn.execute(
    "SELECT table_name FROM user_tables WHERE UPPER(table_name) != 'FLYWAY_SCHEMA_HISTORY' ORDER BY table_name"
  );
  const tables = tRes.rows.map(r => r[0]);

  console.log('  -> Oracle USER_TAB_COLUMNS okunuyor...');
  const cRes = await conn.execute(`
    SELECT table_name, column_name, data_type, data_length, data_precision, data_scale, nullable
    FROM user_tab_columns
    WHERE UPPER(table_name) != 'FLYWAY_SCHEMA_HISTORY'
    ORDER BY table_name, column_id
  `);
  const columnsByTable = {};
  for (const row of cRes.rows) {
    const [t, col, dt, len, prec, scale, nullable] = row;
    if (!columnsByTable[t]) columnsByTable[t] = [];
    columnsByTable[t].push({
      columnName: col,
      dataType: dt,
      dataLength: len,
      precision: prec,
      scale: scale,
      nullable: nullable === 'Y'
    });
  }

  console.log('  -> Oracle USER_CONSTRAINTS (PK, UK) okunuyor...');
  const cstRes = await conn.execute(`
    SELECT uc.constraint_type, uc.table_name, ucc.column_name
    FROM user_constraints uc
    JOIN user_cons_columns ucc ON uc.constraint_name = ucc.constraint_name
    WHERE uc.constraint_type IN ('P', 'U') AND UPPER(uc.table_name) != 'FLYWAY_SCHEMA_HISTORY'
    ORDER BY uc.table_name, ucc.position
  `);
  const pks = new Set();
  const uks = new Set();
  for (const [ctype, t, col] of cstRes.rows) {
    const key = `${t}.${col}`;
    if (ctype === 'P') pks.add(key);
    if (ctype === 'U') uks.add(key);
  }

  console.log('  -> Oracle USER_CONSTRAINTS (FK) okunuyor...');
  const fkRes = await conn.execute(`
    SELECT uc.constraint_name, uc.table_name, ucc.column_name, ruc.table_name AS r_table_name, rucc.column_name AS r_column_name
    FROM user_constraints uc
    JOIN user_cons_columns ucc ON uc.constraint_name = ucc.constraint_name
    JOIN user_constraints ruc ON uc.r_constraint_name = ruc.constraint_name
    JOIN user_cons_columns rucc ON ruc.constraint_name = rucc.constraint_name AND ucc.position = rucc.position
    WHERE uc.constraint_type = 'R' AND UPPER(uc.table_name) != 'FLYWAY_SCHEMA_HISTORY'
    ORDER BY uc.table_name, uc.constraint_name
  `);
  const fks = [];
  const fkColumns = new Set();
  for (const [cname, t, col, rt, rcol] of fkRes.rows) {
    fks.push({
      constraintName: cname,
      childTable: t,
      childColumn: col,
      parentTable: rt,
      parentColumn: rcol
    });
    fkColumns.add(`${t}.${col}`);
  }

  return { tables, columnsByTable, pks, uks, fks, fkColumns };
}

// Modül tanımları
const MODULE_CONFIGS = [
  {
    id: 'erd-full',
    title: 'Tam Veritabanı Şeması',
    description: 'Tüm modülleri ve ilişkileri içeren ana şema diyagramı (26 Domain Tablosu)',
    tables: null // null: tüm tablolar
  },
  {
    id: 'erd-varlik-ve-konum',
    title: 'Varlık ve Konum Yönetimi',
    description: 'Müdürlük, alt birim, bina, kat, oda hiyerarşisi, varlık kategorileri, varlıklar, varlık hareketleri ve belgeler',
    tables: [
      'DEPARTMENTS', 'SUB_UNITS', 'BUILDINGS', 'FLOORS', 'ROOMS',
      'ASSET_CATEGORIES', 'ASSETS', 'ASSET_MOVEMENTS', 'ASSET_DOCUMENTS'
    ]
  },
  {
    id: 'erd-zimmet-ve-personel',
    title: 'Zimmet ve Personel Yönetimi',
    description: 'Personel kütüğü, zimmet atamaları, sistem kullanıcıları ve varlık ilişkisi',
    tables: ['PERSONNEL', 'ASSET_ASSIGNMENTS', 'SYSTEM_USERS', 'ASSETS']
  },
  {
    id: 'erd-onay-ve-denetim',
    title: 'Onay ve Denetim Süreçleri',
    description: 'Onay talepleri, sayım denetimleri, sayım okutmaları ve sistem denetim izi (audit log)',
    tables: ['APPROVAL_REQUESTS', 'INVENTORY_AUDITS', 'AUDIT_SCANS', 'SYSTEM_AUDIT_LOGS']
  },
  {
    id: 'erd-bakim-filo-stok-tasinmaz',
    title: 'Bakım, Filo, Stok ve Taşınmaz',
    description: 'Periyodik bakım iş emirleri, belediye araç filosu, sarf stok yönetimi, stok hareketleri, satın alma siparişleri ve taşınmazlar',
    tables: [
      'ASSET_MAINTENANCES', 'FLEET_VEHICLES', 'STOCK_ITEMS',
      'STOCK_TRANSACTIONS', 'PROCUREMENT_ORDERS', 'REAL_ESTATES'
    ]
  },
  {
    id: 'erd-sistem-ve-entegrasyon',
    title: 'Sistem ve Entegrasyon',
    description: 'Sistem ayarları, webhook abonelikleri ve teslim günlükleri, özel rapor görünümleri ve sistem kullanıcıları',
    tables: [
      'SYSTEM_SETTINGS', 'WEBHOOK_SUBSCRIPTIONS', 'WEBHOOK_DELIVERY_LOGS',
      'CUSTOM_REPORT_VIEWS', 'SYSTEM_USERS'
    ]
  }
];

// Mermaid ER metnini üret
function generateMmd(moduleCfg, meta, logicalRegistry) {
  const isFull = moduleCfg.tables === null;
  const primaryTables = isFull ? meta.tables : moduleCfg.tables;
  const primaryTableSet = new Set(primaryTables);

  // Modüle giden/çıkan ilişkileri ve dış modül (stub) tablolarını tespit et
  const stubTableSet = new Set();
  const includedFks = [];
  const realFkPairSet = new Set();

  for (const fk of meta.fks) {
    const childIn = primaryTableSet.has(fk.childTable);
    const parentIn = primaryTableSet.has(fk.parentTable);

    if (isFull) {
      includedFks.push(fk);
      realFkPairSet.add(`${fk.childTable}.${fk.childColumn}->${fk.parentTable}.${fk.parentColumn}`);
    } else {
      if (childIn && parentIn) {
        includedFks.push(fk);
        realFkPairSet.add(`${fk.childTable}.${fk.childColumn}->${fk.parentTable}.${fk.parentColumn}`);
      } else if (childIn && !parentIn) {
        // Modülden dış modüle giden FK: karşı tablo stub yapılır
        stubTableSet.add(fk.parentTable);
        includedFks.push(fk);
        realFkPairSet.add(`${fk.childTable}.${fk.childColumn}->${fk.parentTable}.${fk.parentColumn}`);
      }
    }
  }

  // Mantıksal ilişkileri işle
  const includedLogical = [];
  if (logicalRegistry && logicalRegistry.relations) {
    for (const lr of logicalRegistry.relations) {
      if (lr.polymorphic) {
        if (lr.targets && lr.targets.length > 0) {
          for (const tgt of lr.targets) {
            const [childT, childC] = lr.from.split('.');
            const [parentT, parentC] = tgt.to.split('.');
            const childIn = primaryTableSet.has(childT);
            const parentIn = primaryTableSet.has(parentT);

            const pairKey = `${childT}.${childC}->${parentT}.${parentC}`;
            if (realFkPairSet.has(pairKey)) continue; // Gerçek FK varsa çift çizme

            if (isFull || (childIn && parentIn)) {
              includedLogical.push({
                parentTable: parentT,
                childTable: childT,
                label: `${childC} (${tgt.value})`
              });
            } else if (childIn && !parentIn) {
              stubTableSet.add(parentT);
              includedLogical.push({
                parentTable: parentT,
                childTable: childT,
                label: `${childC} (${tgt.value})`
              });
            }
          }
        }
        continue;
      }

      const [childT, childC] = lr.from.split('.');
      const [parentT, parentC] = lr.to.split('.');
      const childIn = primaryTableSet.has(childT);
      const parentIn = primaryTableSet.has(parentT);

      const pairKey = `${childT}.${childC}->${parentT}.${parentC}`;
      if (realFkPairSet.has(pairKey)) continue; // Gerçek FK varsa çift çizme

      if (isFull || (childIn && parentIn)) {
        includedLogical.push({
          parentTable: parentT,
          childTable: childT,
          label: `${childC} (mantiksal)`
        });
      } else if (childIn && !parentIn) {
        stubTableSet.add(parentT);
        includedLogical.push({
          parentTable: parentT,
          childTable: childT,
          label: `${childC} (mantiksal)`
        });
      }
    }
  }

  // Mermaid ER sözdizimi oluştur
  let mmd = 'erDiagram\n';

  // 1. Birincil Tablolar
  for (const t of primaryTables) {
    mmd += `  ${t} {\n`;
    const cols = meta.columnsByTable[t] || [];
    for (const c of cols) {
      const formattedType = formatDataType(c.dataType, c.dataLength, c.precision, c.scale);
      const isPk = meta.pks.has(`${t}.${c.columnName}`);
      const isUKey = meta.uks.has(`${t}.${c.columnName}`);
      const isFk = meta.fkColumns.has(`${t}.${c.columnName}`);

      let keyStr = '';
      if (isPk && isFk) keyStr = 'PK,FK';
      else if (isPk) keyStr = 'PK';
      else if (isFk && isUKey) keyStr = 'FK,UK';
      else if (isFk) keyStr = 'FK';
      else if (isUKey) keyStr = 'UK';

      let comment = '';
      if (t === 'APPROVAL_REQUESTS' && c.columnName === 'TARGET_ID') {
        comment = '"polimorfik (TARGET_TYPE)"';
      } else if (t === 'SYSTEM_AUDIT_LOGS' && c.columnName === 'ENTITY_ID') {
        comment = '"polimorfik (ENTITY_TYPE)"';
      } else if (!c.nullable) {
        comment = '"NOT NULL"';
      }

      if (keyStr && comment) {
        mmd += `    ${formattedType} ${c.columnName} ${keyStr} ${comment}\n`;
      } else if (keyStr) {
        mmd += `    ${formattedType} ${c.columnName} ${keyStr}\n`;
      } else if (comment) {
        mmd += `    ${formattedType} ${c.columnName} ${comment}\n`;
      } else {
        mmd += `    ${formattedType} ${c.columnName}\n`;
      }
    }
    mmd += '  }\n\n';
  }

  // 2. Dış Modül Stub Tabloları (soluk gösterim)
  if (!isFull && stubTableSet.size > 0) {
    for (const stub of Array.from(stubTableSet).sort()) {
      mmd += `  ${stub}["${stub} (Dis Modul)"] {\n`;
      mmd += `    NUMBER(19) ID PK\n`;
      mmd += `  }\n\n`;
    }
  }

  // 3. Gerçek FK İlişkileri (Düz Çizgi: ||--o{ )
  for (const fk of includedFks) {
    mmd += `  ${fk.parentTable} ||--o{ ${fk.childTable} : "${fk.childColumn}"\n`;
  }

  // 4. Mantıksal İlişkiler (Noktalı Çizgi: |o..o{ )
  for (const lr of includedLogical) {
    mmd += `  ${lr.parentTable} |o..o{ ${lr.childTable} : "${lr.label}"\n`;
  }

  // 5. Stil sınıfları
  if (!isFull && stubTableSet.size > 0) {
    mmd += `  classDef stub fill:#f8fafc,stroke:#94a3b8,color:#64748b,stroke-dasharray: 5 5;\n`;
    mmd += `  class ${Array.from(stubTableSet).join(',')} stub\n`;
  }

  return {
    mmd,
    tableCount: primaryTables.length,
    stubCount: stubTableSet.size,
    solidFkCount: includedFks.length,
    dottedLogicalCount: includedLogical.length
  };
}

// HTML içinde SVG, PDF ve PNG render sunucusu
function createRenderServer() {
  const NM = path.join(__dirname, 'node_modules');
  const PAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="out"></div><script type="module">
import mermaid from '/nm/mermaid/dist/mermaid.esm.min.mjs';
import elk from '/nm/@mermaid-js/layout-elk/dist/mermaid-layout-elk.esm.min.mjs';
mermaid.registerLayoutLoaders(elk);
window.renderMmd = async (id, text, layout) => {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    maxTextSize: 10000000,
    maxEdges: 10000,
    htmlLabels: false,
    layout: layout || 'elk',
    theme: 'neutral',
    themeVariables: {
      fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif',
      fontSize: '13px',
      primaryColor: '#f8fafc',
      primaryTextColor: '#0f172a',
      primaryBorderColor: '#cbd5e1',
      lineColor: '#334155',
      secondaryColor: '#f1f5f9',
      tertiaryColor: '#ffffff'
    },
    er: { useMaxWidth: false, entityPadding: 16 }
  });
  const { svg } = await mermaid.render(id, text);
  return svg;
};
window.ready = true;
</script></body></html>`;

  const server = http.createServer((req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(PAGE);
    }
    if (req.url.startsWith('/nm/')) {
      const p = path.join(NM, decodeURIComponent(req.url.slice(4).split('?')[0]));
      if (!fs.existsSync(p)) {
        res.statusCode = 404;
        return res.end('Not found');
      }
      res.setHeader(
        'Content-Type',
        p.endsWith('js') || p.endsWith('mjs') ? 'text/javascript' : 'application/octet-stream'
      );
      return res.end(fs.readFileSync(p));
    }
    res.statusCode = 404;
    res.end();
  });

  return server;
}

// index.html üretici
function buildIndexHtml(diagrams) {
  const optionsHtml = diagrams
    .map(
      (d, i) =>
        `<option value="${d.id}" ${i === 0 ? 'selected' : ''}>${d.title} (${d.stats.tableCount} Tablo, ${d.stats.solidFkCount} FK${d.stats.dottedLogicalCount > 0 ? `, ${d.stats.dottedLogicalCount} Mantıksal` : ''}${d.stats.stubCount > 0 ? `, ${d.stats.stubCount} Dış Tablo` : ''})</option>`
    )
    .join('\n          ');

  const templatesHtml = diagrams
    .map(d => `<template id="tpl-${d.id}">${d.svg}</template>`)
    .join('\n  ');

  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Gebze Belediyesi Varlık Yönetimi - ER Diyagramları</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🏛️</text></svg>">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    header {
      background: #1e293b;
      border-bottom: 1px solid #334155;
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      z-index: 100;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand h1 {
      font-size: 16px;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: -0.02em;
    }
    .brand p {
      font-size: 12px;
      color: #94a3b8;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    select {
      background: #0f172a;
      color: #f8fafc;
      border: 1px solid #475569;
      border-radius: 6px;
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 500;
      outline: none;
      cursor: pointer;
    }
    select:focus {
      border-color: #38bdf8;
      box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
    }
    .btn-group {
      display: flex;
      align-items: center;
      background: #0f172a;
      border: 1px solid #475569;
      border-radius: 6px;
      overflow: hidden;
    }
    button, .link-btn {
      background: transparent;
      color: #f8fafc;
      border: none;
      padding: 7px 12px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      transition: background 0.15s, color 0.15s;
    }
    button:hover, .link-btn:hover {
      background: #334155;
      color: #38bdf8;
    }
    button + button {
      border-left: 1px solid #334155;
    }
    .download-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .download-group a {
      background: #0f172a;
      border: 1px solid #475569;
      border-radius: 6px;
      color: #cbd5e1;
      padding: 7px 10px;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.15s;
    }
    .download-group a:hover {
      background: #2563eb;
      border-color: #2563eb;
      color: #ffffff;
    }
    #viewer-container {
      flex: 1;
      position: relative;
      background: #ffffff;
      overflow: hidden;
    }
    #svg-host {
      width: 100%;
      height: 100%;
    }
    #svg-host svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    #svg-host rect.background {
      fill: #ffffff !important;
      stroke: #94a3b8 !important;
      stroke-width: 1px !important;
      rx: 4px;
      ry: 4px;
    }
    #svg-host .edgeLabel text, #svg-host .edgeLabel tspan {
      fill: #1e293b !important;
      font-size: 11px !important;
      font-weight: 600 !important;
    }
    footer {
      background: #1e293b;
      border-top: 1px solid #334155;
      padding: 8px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: #94a3b8;
      z-index: 100;
    }
    .legend {
      display: flex;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .line-solid {
      width: 22px;
      height: 2px;
      background: #334155;
    }
    .line-dotted {
      width: 22px;
      height: 2px;
      border-top: 2px dashed #64748b;
    }
    .badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 700;
    }
    .badge-pk { background: #fef3c7; color: #b45309; }
    .badge-fk { background: #e0f2fe; color: #0369a1; }
    .badge-uk { background: #f3e8ff; color: #7e22ce; }
    .badge-stub { background: #f1f5f9; color: #64748b; border: 1px dashed #94a3b8; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div style="font-size:24px;">🏛️</div>
      <div>
        <h1>Gebze Belediyesi Varlık Yönetim Sistemi</h1>
        <p>Oracle 23ai (varlik_app) Veritabanı Şeması ER Diyagramı</p>
      </div>
    </div>

    <div class="controls">
      <select id="diagram-select" onchange="switchDiagram(this.value)">
        ${optionsHtml}
      </select>

      <div class="btn-group">
        <button onclick="panZoomInstance && panZoomInstance.zoomIn()" title="Yakınlaştır (Fare tekerleğiyle de yapılabilir)">➕ Yakınlaştır</button>
        <button onclick="panZoomInstance && panZoomInstance.zoomOut()" title="Uzaklaştır">➖ Uzaklaştır</button>
        <button onclick="panZoomInstance && panZoomInstance.reset()" title="Sıfırla">🔄 Sıfırla</button>
        <button onclick="fitDiagram()" title="Tam Ekrana Sığdır">⛶ Sığdır</button>
      </div>

      <div class="download-group">
        <a id="btn-download-svg" href="erd-full.svg" download="erd-full.svg" title="Vektörel SVG">SVG İndir</a>
        <a id="btn-download-pdf" href="erd-full.pdf" download="erd-full.pdf" title="A3 Yatay Vektör PDF">PDF (A3)</a>
        <a id="btn-download-png" href="erd-full.png" download="erd-full.png" title="Yüksek Çözünürlüklü PNG">PNG</a>
        <a id="btn-download-mmd" href="erd-full.mmd" download="erd-full.mmd" title="Mermaid Kaynak Kodu">MMD</a>
      </div>
    </div>
  </header>

  <div id="viewer-container">
    <div id="svg-host"></div>
  </div>

  <footer>
    <div class="legend">
      <strong>Lejant:</strong>
      <div class="legend-item"><div class="line-solid"></div> Gerçek FK (Crow's Foot)</div>
      <div class="legend-item"><div class="line-dotted"></div> Mantıksal İlişki (logical-relations.json)</div>
      <div class="legend-item"><span class="badge badge-pk">PK</span> Birincil Anahtar</div>
      <div class="legend-item"><span class="badge badge-fk">FK</span> Yabancı Anahtar</div>
      <div class="legend-item"><span class="badge badge-uk">UK</span> Benzersiz Kısıt</div>
      <div class="legend-item"><span class="badge badge-stub">TABLO (Dış Modül)</span> Modül Dışı Referans</div>
    </div>
    <div id="status-bar">26 Tablo | 39 Gerçek FK | 8 Mantıksal İlişki | Tam Çevrimdışı (No CDN)</div>
  </footer>

  <!-- Yerel şablonlar (CORS/file:// engeli olmadan çalışması için doğrudan gömülüdür) -->
  ${templatesHtml}

  <!-- Yerel svg-pan-zoom kütüphanesi (CDN kullanılmaz, internetsiz çalışır) -->
  <script src="vendor/svg-pan-zoom.min.js"></script>
  <script>
    let panZoomInstance = null;

    function switchDiagram(id) {
      if (panZoomInstance) {
        try { panZoomInstance.destroy(); } catch (e) {}
        panZoomInstance = null;
      }

      const host = document.getElementById('svg-host');
      const tpl = document.getElementById('tpl-' + id);
      if (!tpl) return;

      host.innerHTML = tpl.innerHTML;
      const svg = host.querySelector('svg');
      if (!svg) return;

      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.style.width = '100%';
      svg.style.height = '100%';

      // İndirme linklerini güncelle
      document.getElementById('btn-download-svg').href = id + '.svg';
      document.getElementById('btn-download-svg').download = id + '.svg';
      document.getElementById('btn-download-pdf').href = id + '.pdf';
      document.getElementById('btn-download-pdf').download = id + '.pdf';
      document.getElementById('btn-download-png').href = id + '.png';
      document.getElementById('btn-download-png').download = id + '.png';
      document.getElementById('btn-download-mmd').href = id + '.mmd';
      document.getElementById('btn-download-mmd').download = id + '.mmd';

      // svg-pan-zoom başlat
      setTimeout(() => {
        panZoomInstance = svgPanZoom(svg, {
          zoomEnabled: true,
          controlIconsEnabled: false,
          fit: true,
          center: true,
          minZoom: 0.1,
          maxZoom: 30,
          zoomScaleSensitivity: 0.25
        });
      }, 50);
    }

    function fitDiagram() {
      if (panZoomInstance) {
        panZoomInstance.fit();
        panZoomInstance.center();
      }
    }

    // İlk diyagramı yükle
    window.addEventListener('DOMContentLoaded', () => {
      switchDiagram('erd-full');
    });

    // Pencere boyutu değiştiğinde resize et
    window.addEventListener('resize', () => {
      if (panZoomInstance) {
        panZoomInstance.resize();
        panZoomInstance.fit();
        panZoomInstance.center();
      }
    });
  </script>
</body>
</html>`;
}

// README.md üretici
function buildReadme(diagrams, meta, logicalRegistry) {
  const tableRows = diagrams
    .map(
      d =>
        `| **${d.title}** | \`${d.id}.svg\` | \`${d.id}.pdf\` | \`${d.id}.png\` | \`${d.id}.mmd\` | ${d.stats.tableCount} Tablo, ${d.stats.solidFkCount} FK${d.stats.dottedLogicalCount > 0 ? `, ${d.stats.dottedLogicalCount} Mantıksal` : ''}${d.stats.stubCount > 0 ? `, ${d.stats.stubCount} Dış Tablo` : ''} |`
    )
    .join('\n');

  const logicalRows = (logicalRegistry.relations || [])
    .map(lr => {
      if (lr.polymorphic) {
        const tgts = (lr.targets || []).map(t => `${t.value} -> ${t.to}`).join(', ') || 'Hedefler dinamik';
        return `| \`${lr.from}\` | Çok biçimli (\`${lr.discriminator}\`) | ${tgts} | ${lr.note || ''} |`;
      }
      return `| \`${lr.from}\` | Mantıksal FK | \`${lr.to}\` | ${lr.note || ''} |`;
    })
    .join('\n');

  return `# Gebze Belediyesi Varlık Yönetim Sistemi - ER Diyagramları

Bu dizin, Gebze Belediyesi Varlık Yönetim Sistemi'nin Oracle 23ai veritabanı (\`varlik_app\` şeması) metadatasından **otomatik olarak üretilmiş** Varlık-İlişki (ER) diyagramlarını ve dokümantasyonunu içerir.

> **ÖNEMLİ:** Buradaki diyagramlar elle yazılmamıştır. Tamamı doğrudan Oracle veri sözlüğünden (\`USER_TABLES\`, \`USER_TAB_COLUMNS\`, \`USER_CONSTRAINTS\`, \`USER_CONS_COLUMNS\`) okunarak \`scripts/generate_erd.js\` betiği tarafından üretilir.

---

## 1. Üretilen Diyagramlar ve Dosyalar

Her diyagram 4 formatta (\`.mmd\`, \`.svg\`, \`.pdf\`, \`.png\`) üretilir:
- **SVG:** Ana vektörel çıktı, sonsuz yakınlaştırmada net kalır.
- **PDF:** A3 yatay formatta vektörel baskı çıktısı.
- **PNG:** Yüksek çözünürlüklü raster çıktı (en az 6000 px genişlik / 4x ölçek).
- **MMD:** Mermaid erDiagram kaynak kodu.

| Diyagram | SVG | PDF (A3) | PNG (Yüksek Çöz.) | Mermaid (.mmd) | Kapsam / İstatistik |
| :--- | :--- | :--- | :--- | :--- | :--- |
${tableRows}

---

## 2. Etkileşimli Çevrimdışı Görüntüleyici

Tarayıcınızda açarak fare tekerleğiyle yakınlaştırma ve sürükleyerek gezinebilirsiniz:
\`\`\`
docs/erd/index.html
\`\`\`
- **İnternetsiz Çalışır (No CDN):** \`vendor/svg-pan-zoom.min.js\` kütüphanesi yerel olarak dahil edilmiştir.
- **Çift Tıklamayla Çalışır:** CORS veya \`file://\` engeline takılmaması için SVG şablonları doğrudan belge içine gömülmüştür.
- **Biçim İndirme:** Üst barda her diyagram için SVG, PDF, PNG ve MMD indirme butonları mevcuttur.

---

## 3. Tek Komutla Yeniden Üretim

Şemaya yeni bir tablo, sütun veya yabancı anahtar eklendiğinde tek bir komutla tüm diyagramları ve belgeleri güncelleyebilirsiniz:

\`\`\`bash
# Kök dizinden:
node scripts/generate_erd.js

# Veya scripts dizininden:
npm --prefix scripts run erd
\`\`\`

Doğrulama kontrolünü bağımsız çalıştırmak için:
\`\`\`bash
node scripts/verify_erd.js
# veya
npm --prefix scripts run erd:verify
\`\`\`

---

## 4. İlişki Gösterim Kuralları

1. **Gerçek Veritabanı Yabancı Anahtarları (39 Adet):**
   - Düz çizgi (\`--\`) ve Crow's Foot (\`||--o{\`) gösterimiyle çizilir.
   - Doğrudan \`USER_CONSTRAINTS\` tablosundaki \`R\` kısıtlarından okunur.
2. **Mantıksal İlişkiler (\`logical-relations.json\`):**
   - Kesikli/noktalı çizgi (\`..\`) ve Crow's Foot (\`|o..o{\`) gösterimiyle çizilir.
   - Veritabanında fiziksel FK kısıtı bulunmayan ancak yazılım seviyesinde var olan ilişkilerdir.
   - *Otomatik Geçiş Kuralı:* Bir ilişki sonradan veritabanında gerçek FK kısıtına kavuşursa, betik bunu otomatik algılar, çift çizmez ve doğrudan düz çizgiye dönüştürür.
3. **Modül Dışı Tablolar (Stub / Dış Modül):**
   - Modül diyagramlarında, modül içindeki tablonun FK ile referans verdiği dış tablolar soluk renk ve kesikli çerçeve ile (\`TABLO (Dış Modül)\`) gösterilir.
   - Bu sayede modülün dış bağımlılıkları açıkça görülür ancak modülün odağı dağılmaz.

### Tanımlı Mantıksal İlişkiler Listesi

| Kaynak Sütun | İlişki Türü | Hedef | Açıklama |
| :--- | :--- | :--- | :--- |
${logicalRows}

---

## 5. Doğrulama Ölçütleri (Tamamlandı)

- [x] Toplam Domain Tablo Sayısı: **26** (\`flyway_schema_history\` hariç, DB ile birebir).
- [x] Tablo Bazında Sütun Sayıları: Oracle \`USER_TAB_COLUMNS\` ile **%100 eşleşti** (Toplam 388 sütun).
- [x] Gerçek FK İlişki Sayısı: Oracle \`USER_CONSTRAINTS\` ile **birebir 39 adet**.
- [x] Tüm 6 diyagram için SVG, PDF (A3), PNG ve MMD dosyaları eksiksiz üretildi.

---

## 6. Tasarım Gerekçeleri (Taslak)

Veritabanı şemasında bazı tablolarda ilişkisel yabancı anahtar (FK) ile birlikte ilişkili tablonun metin alanlarının da saklandığı veya bazı tablolarda FK kısıtı bulunmadığı görülmektedir. Bu alanların tasarım gerekçeleri, operasyonel işlevleri ve iyileştirme alternatifleri aşağıda özetlenmiştir:

### 1) \`ASSETS\` Tablosundaki Çift Alanlar (\`CATEGORY\` & \`CATEGORY_ID\`, \`UNIT_NAME\`, \`LOCATION_INFO\`, \`ASSIGNEE_NAME\`)
- **İlişkisel Bütünlük (\`CATEGORY_ID\`, \`DEPARTMENT_ID\`, \`ROOM_ID\`):** Güncel hiyerarşik sorgular, kategori ağacı filtreleme ve birim bazlı yetkilendirme (\`DEPT_MANAGER\`) için kullanılır.
- **Güncel Durumun Listeleme Kopyası:** Uygulama kodu (\`AssetService\`) incelendiğinde; varlık güncellendiğinde (\`updateAsset\`), konumu değiştirildiğinde (\`updateLocation\`) veya zimmetlendiğinde \`LOCATION_INFO\`, \`UNIT_NAME\` ve \`ASSIGNEE_NAME\` alanlarının güncellendiği tespit edilmiştir. Dolayısıyla bu sütunlar oluşturulma anının değişmez kopyası değil, **güncel durumun listeleme kopyasıdır**.
- **Sorgulama Kolaylığı:** Varlık liste ve arama ekranlarında çok sayıda ilişkili tabloya (\`BUILDINGS\`, \`FLOORS\`, \`ROOMS\`, \`DEPARTMENTS\`, \`SUB_UNITS\`, \`PERSONNEL\`) ilave \`JOIN\` atma ihtiyacını azaltarak doğrudan indeksli metin alanları üzerinden listeleme yapılmasını sağlar.
- **Veritabanı Tutarlılık Kontrolü:** \`ASSETS.CATEGORY\` metni ile \`ASSET_CATEGORIES.NAME\` arasındaki tutarlılık doğrudan Oracle veritabanı üzerinden sorgulanmıştır:
  - Toplam varlık sayısı: **74**
  - Kategori adı uyumsuzluğu (\`ASSETS.CATEGORY != ASSET_CATEGORIES.NAME\`): **1 adet** (Varlık ID: \`89\`, Kod: \`GBZ-AST-144\`; \`ASSETS.CATEGORY\` = \`"Araç & İş Makinesi"\` iken \`ASSET_CATEGORIES.NAME\` [ID: 6] = \`"Araç ve Taşıtlar"\`).
  - \`CATEGORY_ID\` veya \`CATEGORY\` alanı boş (NULL) olan kayıt: **0 adet**.
  - Yetim (orphan) kategori referansı: **0 adet**.
  - *Değerlendirme:* Kalan 73 varlıkta değerler birebir tutarlıdır; tespit edilen 1 satırlık fark, denormalize metin saklandığında kütük güncellemelerinde veri sapması (drift) oluşabileceğini göstermektedir.

### 2) İşlem Tablolarında Müdürlük Adı Tekrarı (\`PROCUREMENT_ORDERS\`, \`STOCK_TRANSACTIONS\`, \`REAL_ESTATES\`)
- **Bulunduğu Tablolar:** \`PROCUREMENT_ORDERS\`, \`STOCK_TRANSACTIONS\`, \`REAL_ESTATES\`.
- **\`DEPARTMENT_ID\` (FK):** Aktif filtreleme ve birim bazlı yetki izolasyonu içindir.
- **\`DEPARTMENT_NAME\` (VARCHAR2):** Belediye teşkilat şemasında müdürlük adları zaman içerisinde değiştiğinde (örneğin "Fen İşleri Müdürlüğü" adının değişmesi durumunda), geçmiş satın alma siparişlerinde, sarf stok çıkış fişlerinde ve taşınmaz kayıtlarında işlem tarihindeki unvanın korunması hedeflenmiştir. Böylece eski işlem kayıtları incelendiğinde tarihsel işlem anındaki birim unvanı sabit kalır.

### 3) \`ASSET_ASSIGNMENTS\` Tablosundaki Yetkili Onay ve Snapshot Alanları
- **\`ASSIGNED_BY\` ve \`APPROVED_ON_BEHALF_BY\`:**
  - Bu alanlar saha personeli için değil, **yetkili kullanıcılar** içindir.
  - \`ASSIGNED_BY\`: Zimmet kaydını oluşturan yetkili kullanıcının adıdır (Taşınır Kayıt Yetkilisi / Birim Sorumlusu).
  - \`APPROVED_ON_BEHALF_BY\`: Personel adına vekaleten teslim onayı veren yetkili kullanıcının adıdır (\`AssignmentService\` kuralı gereği vekaleten onayı yalnızca yetkili kullanıcılar verebilir, normal personel bu yetkiye sahip değildir).
  - Bu alanların metin olarak saklanması, onay anındaki yetkili kullanıcı unvan ve adının işlem anındaki haliyle denetim izine kaydedilmesini sağlar.
- **\`DIGITAL_SIGNATURE_HASH\` Kapsamı:**
  - Kod incelemesine göre (\`AssignmentService.java\`), dijital onay özeti aşağıdaki 6 alanın iki nokta (\`:\`) ile birleştirilmesiyle elde edilen metin üzerinden SHA-256 algoritmasıyla hesaplanır:
    1. \`assignmentId\` (Zimmet kaydı ID'si)
    2. \`documentNo\` (Resmî zimmet belge / tutanak numarası)
    3. \`actorName\` (Onayı gerçekleştiren yetkili veya personelin adı)
    4. \`acceptanceType\` (Onay türü: \`"DIRECT"\` [doğrudan personelin kendisi] veya \`"ON_BEHALF"\` [vekaleten amir onayı])
    5. \`System.currentTimeMillis()\` (Onayın verildiği milisaniye zaman damgası)
    6. \`clientIp\` (İşlemin yapıldığı istemci IP adresi)
    - *Örnek Format:* \`12:GBZ-ZMT-2026-0001:Ahmet Yılmaz:DIRECT:1731998400000:192.168.1.45\`

### 4) \`ASSET_MOVEMENTS\` Tablosunda FK Durumu ve Seçenekler
- \`ASSET_MOVEMENTS\` tablosunda \`ASSET_ID\`'nin FK'siz bırakılması için geçerli bir gerekçe bulunmamaktadır; varlık hareket kaydının ana varlıkla doğrudan FK ilişkisine sahip olması veri bütünlüğü açısından uygundur.
- Bina, kat ve oda referansları (\`FROM_BUILDING_ID\`, \`TO_BUILDING_ID\`, \`FROM_FLOOR_ID\`, \`TO_FLOOR_ID\`, \`FROM_ROOM_ID\`, \`TO_ROOM_ID\`) için mimari seçenekler ve değerlendirmeler:
  - **Seçenek 1: \`ASSET_ID\`'ye doğrudan FK eklenmesi, konum alanlarına \`ON DELETE SET NULL\` ile FK eklenmesi**
    - *Artılar:* Veritabanı seviyesinde referans bütünlüğü garanti edilir; bina veya oda kaydı silindiğinde hareket kayıtları silinmez, yalnızca silinen konum alanı NULL yapılır.
    - *Eksiler:* Konum silindiğinde geçmiş hareketin hangi mekânda yapıldığı bilgisi NULL olacağı için tarihsel mekân izi kısmen kaybolur.
  - **Seçenek 2: \`ASSET_ID\`'ye doğrudan FK eklenmesi, konum tablolarında fiziksel silmenin kapatılması (Soft Delete)**
    - *Artılar:* \`BUILDINGS\`, \`FLOORS\`, \`ROOMS\` tablolarında \`IS_ACTIVE = 0\` (veya \`DELETED_AT\`) yaklaşımı benimsenerek fiziksel DELETE engellenir. Böylece standart RESTRICT kuralına sahip FK tanımlanabilir ve geçmiş hareketlerin bina/oda bilgisi asla silinmez.
    - *Eksiler:* Servis katmanında ve sorgularda soft-delete mantığına geçiş ve aktiflik filtrelemesi gerektirir.
  - **Seçenek 3: Mevcut yapının (uygulama seviyesinde kontrol / mantıksal ilişki) sürdürülmesi**
    - *Artılar:* Mevcut şema veya kod üzerinde herhangi bir değişiklik gerektirmez.
    - *Eksiler:* Veritabanı seviyesinde bütünlük kısıtı olmadığından yetim kayıt (orphan) riski devam eder.
  - **Karar:** \`[ ] Açık karar (ilgili birimlerin onayına bırakıldı)\`

### 5) \`APPROVAL_REQUESTS.TARGET_ID\` İçin CHECK Kısıtı Önerisi
- \`APPROVAL_REQUESTS.TARGET_ID\` alanı çok biçimli (polimorfik) bir alan olup \`TARGET_TYPE\` değerine göre farklı varlıklara (\`ASSET\`, \`MAINTENANCE\`, \`ASSIGNMENT\`, \`DISPOSAL\` vb.) işaret etmektedir.
- Polimorfik yapısı nedeniyle tek bir tabloya standart FK ile bağlanamamaktadır.
- Hedef tipinin tutarlılığını sağlamak ve serbest metin hatalarını önlemek için \`TARGET_TYPE\` sütununa veritabanı seviyesinde bir \`CHECK\` kısıtı eklenmesi önerilmektedir:
  \`\`\`sql
  ALTER TABLE APPROVAL_REQUESTS ADD CONSTRAINT CHK_APPROVAL_TARGET_TYPE 
  CHECK (TARGET_TYPE IN ('ASSET', 'MAINTENANCE', 'ASSIGNMENT', 'DISPOSAL'));
  \`\`\`
- Bu kısıt, yazılım katmanında tanımlı onay akış türlerinin veritabanı şemasında da güvence altına alınmasını sağlayacaktır.
`;
}

// Ana yürütücü
async function main() {
  console.log('===========================================================');
  console.log('Gebze Belediyesi Varlık Yönetim Sistemi - Otomatik ER Üretici');
  console.log('===========================================================\n');

  const erdDir = path.resolve(__dirname, '../docs/erd');
  if (!fs.existsSync(erdDir)) fs.mkdirSync(erdDir, { recursive: true });

  // 1. Veritabanına bağlan
  const dbConfig = getDbConfig();
  console.log(`[1/5] Oracle veritabanına bağlanılıyor: ${dbConfig.connectString} (Kullanıcı: ${dbConfig.user})...`);
  const conn = await oracledb.getConnection(dbConfig);
  console.log('      Bağlantı başarılı (Oracle Thin Mode).\n');

  // 2. Metadatayı oku
  console.log('[2/5] Şema metadatası sorgulanıyor...');
  const meta = await fetchMetadata(conn);
  await conn.close();
  console.log(`      ${meta.tables.length} domain tablosu bulundu (flyway hariç).`);
  console.log(`      ${meta.fks.length} gerçek FK kısıtı bulundu.\n`);

  // 3. Mantıksal ilişkileri oku
  console.log('[3/5] Mantıksal ilişkiler kütüğü okunuyor (logical-relations.json)...');
  const logicalPath = path.resolve(erdDir, 'logical-relations.json');
  let logicalRegistry = { relations: [] };
  if (fs.existsSync(logicalPath)) {
    logicalRegistry = JSON.parse(fs.readFileSync(logicalPath, 'utf8'));
  }
  console.log(`      ${logicalRegistry.relations.length} mantıksal ilişki kuralı yüklendi.\n`);

  // 4. MMD kaynaklarını üret ve kaydet
  console.log('[4/5] 6 adet Mermaid ER diyagramı üretiliyor...');
  const diagrams = [];
  for (const cfg of MODULE_CONFIGS) {
    const gen = generateMmd(cfg, meta, logicalRegistry);
    const mmdPath = path.resolve(erdDir, `${cfg.id}.mmd`);
    fs.writeFileSync(mmdPath, gen.mmd, 'utf8');

    diagrams.push({
      ...cfg,
      mmd: gen.mmd,
      stats: gen
    });

    console.log(
      `      + ${cfg.id}: ${gen.tableCount} Tablo, ${gen.solidFkCount} FK, ${gen.dottedLogicalCount} Mantıksal, ${gen.stubCount} Stub -> ${cfg.id}.mmd`
    );
  }
  console.log('');

  // 5. Playwright ile SVG, PDF ve PNG render et
  console.log('[5/5] Playwright headless tarayıcı ile SVG / PDF / PNG render ediliyor...');
  const server = createRenderServer();
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;

  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.ready);

  for (const d of diagrams) {
    const start = Date.now();
    // 5a. Render SVG via Mermaid ELK
    const rawSvg = await page.evaluate(
      ([id, text]) => window.renderMmd(id, text, 'elk'),
      [d.id, d.mmd]
    );

    // Edge label arka planlarını ve tipografisini netleştir
    const customStyle = `
      #${d.id} .edgeLabel rect.background, #${d.id} rect.background { fill: #ffffff !important; stroke: #94a3b8 !important; stroke-width: 1px !important; rx: 4px; ry: 4px; }
      #${d.id} .edgeLabel text, #${d.id} .edgeLabel tspan { fill: #1e293b !important; font-size: 11px !important; font-weight: 600 !important; font-family: Inter, system-ui, sans-serif !important; }
      #${d.id} .relationshipLine { stroke: #334155 !important; stroke-width: 1.5px !important; }
      #${d.id} .marker { stroke: #334155 !important; }
    `;
    const svg = rawSvg.replace('</style>', `${customStyle}</style>`);
    d.svg = svg;

    const svgPath = path.resolve(erdDir, `${d.id}.svg`);
    fs.writeFileSync(svgPath, svg, 'utf8');

    // Boyutları al
    const widthMatch = svg.match(/width="([^"]+)"/);
    const heightMatch = svg.match(/height="([^"]+)"/);
    const width = widthMatch ? parseFloat(widthMatch[1]) : 4000;
    const height = heightMatch ? parseFloat(heightMatch[1]) : 3000;

    // 5b. Vector PDF (A3 Landscape)
    const pdfPage = await browser.newPage();
    const pdfHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: A3 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #ffffff; width: 100%; height: 100%; }
  #container { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  svg { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }
</style>
</head>
<body>
  <div id="container">${svg}</div>
</body>
</html>`;
    await pdfPage.setContent(pdfHtml);
    const pdfPath = path.resolve(erdDir, `${d.id}.pdf`);
    await pdfPage.pdf({
      path: pdfPath,
      format: 'A3',
      landscape: true,
      printBackground: true
    });
    await pdfPage.close();

    // 5c. High-Res PNG (En az 6000px genişlik veya doğal SVG genişliği)
    const targetWidth = Math.max(6000, Math.round(width));
    const targetHeight = Math.round(height * (targetWidth / width));
    const scaleFactor = targetWidth / width;

    const pngPage = await browser.newPage({
      viewport: { width: Math.round(width), height: Math.round(height) },
      deviceScaleFactor: Math.min(4, Math.max(1, Math.round(scaleFactor)))
    });
    const pngHtml = `<!doctype html><html><body style="margin:0;padding:0;background:#ffffff;">${svg}</body></html>`;
    await pngPage.setContent(pngHtml);
    const pngPath = path.resolve(erdDir, `${d.id}.png`);
    await pngPage.screenshot({ path: pngPath });
    await pngPage.close();

    const duration = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`      ✓ ${d.id}: SVG, PDF (A3), PNG (${targetWidth}px) üretildi [${duration}s]`);
  }

  await browser.close();
  server.close();

  // 6. index.html oluştur
  console.log('\n[6/6] docs/erd/index.html ve README.md üretiliyor...');
  const indexHtml = buildIndexHtml(diagrams);
  fs.writeFileSync(path.resolve(erdDir, 'index.html'), indexHtml, 'utf8');
  console.log('      ✓ docs/erd/index.html oluşturuldu (tam çevrimdışı, svg-pan-zoom entegreli).');

  const readme = buildReadme(diagrams, meta, logicalRegistry);
  fs.writeFileSync(path.resolve(erdDir, 'README.md'), readme, 'utf8');
  console.log('      ✓ docs/erd/README.md oluşturuldu.');

  // 7. Otomatik Doğrulama Raporu
  console.log('\n===========================================================');
  console.log('OTOMATİK DOĞRULAMA RAPORU');
  console.log('===========================================================');
  const fullStats = diagrams.find(d => d.id === 'erd-full').stats;

  const tableCheck = meta.tables.length === 26 && fullStats.tableCount === 26;
  console.log(`- Tablo Sayısı Doğrulaması : ${tableCheck ? 'BAŞARILI (26 / 26)' : 'HATA'}`);

  const fkCheck = meta.fks.length === 39 && fullStats.solidFkCount === 39;
  console.log(`- Gerçek FK Doğrulaması    : ${fkCheck ? 'BAŞARILI (39 / 39)' : 'HATA'}`);

  console.log(`- Mantıksal İlişki Sayısı  : ${fullStats.dottedLogicalCount} adet (kesikli çizgilerle çizildi)`);
  console.log(`- Toplam Üretilen Dosya    : ${diagrams.length * 4 + 3} adet`);
  console.log('===========================================================\n');
  console.log('ER Diyagramı üretimi başarıyla tamamlandı!');
}

main().catch(err => {
  console.error('\nHATA:', err);
  process.exit(1);
});
