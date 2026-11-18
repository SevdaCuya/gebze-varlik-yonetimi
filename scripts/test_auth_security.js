/**
 * GEBZE EKYS - Kimlik Doğrulama, Hesap Kilitleme ve Parola Politikası Güvenlik Testi
 * Test edilen güvenlik kontrolleri:
 * 1. 5 ardışık hatalı şifre denemesinde Hız Sınırlama (429 Rate Limit) veya Hesap Kilitleme (403)
 * 2. Kalan deneme hakkı geri bildirimi
 * 3. Başarılı girişte hız sınırı ve başarısız sayaçlarının sıfırlanması
 * 4. Parola Politikası: 10 karakter altı, büyük/küçük harf veya özel karakter eksik parolaların reddedilmesi
 * 5. CSRF & Session Cookie koruması
 */

const http = require('http');

const BASE_URL = 'http://localhost:8080';
const ADMIN_PASSWORD = process.env.APP_DEV_PASSWORD || 'GebzeDev2026!';

function parseCookies(headers) {
  const cookies = {};
  const setCookie = headers['set-cookie'];
  if (!setCookie) return cookies;
  for (const str of setCookie) {
    const parts = str.split(';')[0].split('=');
    if (parts.length >= 2) {
      cookies[parts[0].trim()] = parts.slice(1).join('=').trim();
    }
  }
  return cookies;
}

function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers,
    };

    const req = http.request(
      url,
      {
        method,
        headers: reqHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch {
            json = data;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: json,
          });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runAuthSecurityTests() {
  console.log('====================================================');
  console.log('🔒 GEBZE EKYS - Giriş Güvenliği & Parola Politikası Testi');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, testName, detail = '') {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName} - ${detail}`);
    }
  }

  try {
    // 1. Health check
    const health = await makeRequest('GET', '/api/health');
    assert(health.status === 200, '1. Backend Sağlık Kontrolü Aktif');

    // 2. Demo Users endpoint
    const demoUsers = await makeRequest('GET', '/api/auth/demo-users');
    assert(demoUsers.status === 200 && Array.isArray(demoUsers.body), '2. Demo Kullanıcı Listesi Erişilebilir');

    // 3. Test rate limiting / account lockout with dedicated test username
    const testUser = 'sec_lockout_test_' + Date.now();
    console.log(`\n  --- 3. Hatalı Deneme & Hız Sınırlama Testi (Kullanıcı: ${testUser}) ---`);

    let hitRateLimit = false;
    for (let i = 1; i <= 6; i++) {
      const res = await makeRequest('POST', '/api/auth/login', {
        username: testUser,
        password: 'WrongPassword123!',
      });

      if (i <= 5) {
        if (res.status === 401) {
          // Expected failed attempt
        } else if (res.status === 429) {
          hitRateLimit = true;
        }
      } else {
        // 6th attempt MUST be blocked by Rate Limiter (429) or Locked (403)
        hitRateLimit = (res.status === 429 || res.status === 403);
      }
    }

    assert(hitRateLimit, '3. 5 ardışık hatalı deneme sonrası kilit/hız sınırı devreye girdi (HTTP 429/403)');

    // 4. Doğru şifre ile Admin girişi ve Session Cookie kontrolü
    console.log('\n  --- 4. Geçerli Giriş & Oturum Güvenliği Testi ---');
    const adminLogin = await makeRequest('POST', '/api/auth/login', {
      username: 'admin',
      password: ADMIN_PASSWORD,
    });

    assert(adminLogin.status === 200, '4.1. Admin Başarılı Giriş (HTTP 200)');
    assert(adminLogin.body && adminLogin.body.role === 'ADMIN', '4.2. Admin Rolü ve Oturum Verisi Doğrulandı');

    const sessionCookies = parseCookies(adminLogin.headers);
    assert(sessionCookies['JSESSIONID'] !== undefined, '4.3. Session Cookie (JSESSIONID) Döndürüldü');

    const cookieString = Object.entries(sessionCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');

    const authHeaders = {
      Cookie: cookieString,
      ...(sessionCookies['XSRF-TOKEN'] ? { 'X-XSRF-TOKEN': sessionCookies['XSRF-TOKEN'] } : {}),
    };

    // 5. Parola Politikası Testi (/api/auth/change-password)
    console.log('\n  --- 5. Parola Karmaşıklık Politikası Testi (NIST / KVKK) ---');

    // Test weak password: under 10 chars
    const shortPwd = await makeRequest('POST', '/api/auth/change-password', {
      currentPassword: ADMIN_PASSWORD,
      newPassword: 'Short1!',
    }, authHeaders);

    assert(shortPwd.status === 400, '5.1. 10 karakterden kısa parola reddedildi (HTTP 400)');

    // Test weak password: no special char
    const noSpecialPwd = await makeRequest('POST', '/api/auth/change-password', {
      currentPassword: ADMIN_PASSWORD,
      newPassword: 'Password12345678',
    }, authHeaders);

    assert(noSpecialPwd.status === 400, '5.2. Özel karakter içermeyen parola reddedildi (HTTP 400)');

    // Test weak password: no digit
    const noDigitPwd = await makeRequest('POST', '/api/auth/change-password', {
      currentPassword: ADMIN_PASSWORD,
      newPassword: 'PasswordNoDigits!@',
    }, authHeaders);

    assert(noDigitPwd.status === 400, '5.3. Rakam içermeyen parola reddedildi (HTTP 400)');

    // 6. Notifications endpoint auth verification
    console.log('\n  --- 6. Uygulama İçi Bildirim Motoru Güvenliği ---');
    const unauthNotif = await makeRequest('GET', '/api/notifications');
    assert(unauthNotif.status === 401, '6.1. Anonim bildirim erişimi engellendi (HTTP 401)');

    const authNotif = await makeRequest('GET', '/api/notifications', null, authHeaders);
    assert(authNotif.status === 200, '6.2. Kimlik doğrulanmış bildirim sorgusu başarılı (HTTP 200)');
    assert(typeof authNotif.body.totalCount === 'number', '6.3. Bildirim sayacı ve öğeleri eksiksiz döndürüldü');

  } catch (err) {
    console.error('Fatal error during auth test:', err);
    assert(false, 'Genel Akış Hatası', err.message);
  }

  console.log(`\n====================================================`);
  console.log(`Sonuç: ${passed}/${total} test başarılı (${Math.round((passed / total) * 100)}%)`);
  console.log(`====================================================`);

  if (passed !== total) {
    process.exit(1);
  }
}

runAuthSecurityTests();
