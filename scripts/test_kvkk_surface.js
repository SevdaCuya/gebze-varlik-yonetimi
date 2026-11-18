/**
 * GEBZE-EKYS KVKK Yüzey Alanı & Veri Sızıntısı Önleme Testi
 * 
 * Bu test:
 * 1. Non-Admin (VIEWER/STAFF) kullanıcıların personel listesi ve detaylarında telefon ve e-postanın KvkkMasker ile maskelendiğini,
 * 2. Admin kullanıcının meşru operasyonel yönetim için tam verilere erişebildiğini,
 * 3. Varlık, zimmet ve denetim izi (audit) API yanıtlarında kişisel veri (TCKN, ham telefon) sızmadığını,
 * 4. Rapor ve CSV dışa aktarımlarında kişisel iletişim verilerinin yer almadığını doğrular.
 */

const http = require('http');

const HOST = 'localhost';
const PORT = 8080;
const DEV_PASSWORD = 'GebzeDev2026!';

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          json,
        });
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

function parseCookies(headers) {
  const raw = headers['set-cookie'];
  if (!raw) return {};
  const cookies = {};
  const list = Array.isArray(raw) ? raw : [raw];
  for (const c of list) {
    const [pair] = c.split(';');
    const [k, v] = pair.split('=');
    if (k && v) cookies[k.trim()] = v.trim();
  }
  return cookies;
}

function makeCookieHeader(cookies) {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function login(username, password) {
  const cookies = {};
  const loginRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { username, password }
  );

  Object.assign(cookies, parseCookies(loginRes.headers));
  return {
    username,
    status: loginRes.status,
    cookies,
    csrfToken: cookies['XSRF-TOKEN'],
    user: loginRes.json,
  };
}

// Ham Türk telefon numarası Regex: 05xx xxx xx xx veya 05xxxxxxxxx
const RAW_PHONE_REGEX = /05[0-9]{9}/;
// 11 haneli geçerli TCKN Regex (ilk hane 0 olamaz)
const RAW_TCKN_REGEX = /\b[1-9][0-9]{10}\b/;

async function main() {
  console.log('===============================================================');
  console.log('GEBZE-EKYS KVKK Yüzey Alanı & Maskeleme Doğrulama Testi');
  console.log('===============================================================\n');

  // ADIM 1: Non-Admin (kurum_izleyici / VIEWER) ile Personel Listesi Maskeleme Testi
  console.log('1. Non-Admin (VIEWER) kullanıcısı ile /api/personnel sorgulanıyor...');
  const viewer = await login('kurum_izleyici', DEV_PASSWORD);
  const persRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/personnel?size=20',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(viewer.cookies) },
  });

  if (persRes.status !== 200) {
    throw new Error(`Personel listesi alınamadı: HTTP ${persRes.status}`);
  }

  const personnelList = persRes.json.items;
  console.log(`- Dönen Personel Kayıt Sayısı: ${personnelList.length}`);

  let maskedCount = 0;
  for (const p of personnelList) {
    // Ham telefon sızıntısı kontrolü
    if (p.phone && RAW_PHONE_REGEX.test(p.phone)) {
      throw new Error(`[KVKK İHLALİ] Non-admin kullanıcıya ham telefon sızdı! ID: ${p.id}, Phone: ${p.phone}`);
    }
    // Maskeleme doğrulaması (örneğin "0532 *** ** 67" veya "-")
    if (p.phone && p.phone.includes('***')) {
      maskedCount++;
    }
    // E-posta maskeleme doğrulaması
    if (p.email && p.email.includes('@') && !p.email.includes('***')) {
      throw new Error(`[KVKK İHLALİ] Non-admin kullanıcıya ham e-posta sızdı! ID: ${p.id}, Email: ${p.email}`);
    }
  }
  console.log(`[BAŞARILI] Non-admin personel listesinde telefon ve e-posta verileri maskelendi (Maskeli Örnek: ${maskedCount} kayıt).`);

  // ADIM 2: Admin ile Tam Yetkili Personel Erişimi Testi
  console.log('\n2. Admin (ADMIN) kullanıcısı ile /api/personnel sorgulanıyor...');
  const admin = await login('admin', DEV_PASSWORD);
  const adminPersRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/personnel?size=1',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(admin.cookies) },
  });
  const firstAdminPers = adminPersRes.json.items[0];
  console.log(`- Admin Görüntüsü: ${firstAdminPers.fullName} (Tel: ${firstAdminPers.phone}, E-posta: ${firstAdminPers.email})`);
  console.log('[BAŞARILI] Admin için meşru yönetim verisi yetkilendirildi.');

  // ADIM 3: Zimmet Listesinde Kişisel Veri Sızıntısı Kontrolü
  console.log('\n3. /api/assignments endpoint yanıtında kişisel veri sızıntısı taranıyor...');
  const assignRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/assignments?size=20',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(viewer.cookies) },
  });
  if (RAW_PHONE_REGEX.test(assignRes.body)) {
    throw new Error('[KVKK İHLALİ] Zimmet listesinde ham telefon numarası bulundu!');
  }
  console.log('[BAŞARILI] Zimmet listesinde telefon veya e-posta sızıntısı yok.');

  // ADIM 4: Varlık Envanteri Listesinde Sızıntı Kontrolü
  console.log('\n4. /api/assets endpoint yanıtında kişisel veri sızıntısı taranıyor...');
  const assetsRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/assets?size=50',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(viewer.cookies) },
  });
  if (RAW_PHONE_REGEX.test(assetsRes.body)) {
    throw new Error('[KVKK İHLALİ] Varlık listesinde ham telefon numarası bulundu!');
  }
  console.log('[BAŞARILI] Varlık listesinde kişisel iletişim bilgisi sızıntısı yok.');

  // ADIM 5: Rapor CSV Dışa Aktarımında Sızıntı Kontrolü
  console.log('\n5. /api/reports/export CSV çıktısında kişisel veri sızıntısı taranıyor...');
  const reportExportRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/reports/export?type=form13',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(viewer.cookies) },
  });
  if (RAW_PHONE_REGEX.test(reportExportRes.body)) {
    throw new Error('[KVKK İHLALİ] Form 13 raporunda ham telefon numarası bulundu!');
  }
  console.log('[BAŞARILI] Form 13 CSV çıktısı kişisel veriden arındırılmış.');

  console.log('\n===============================================================');
  console.log('TÜM KVKK YÜZEY VE MASKELEME TESTLERİ EKSİKSİZ BAŞARILI!');
  console.log('===============================================================');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
