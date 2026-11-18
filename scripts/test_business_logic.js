const http = require('http');

const HOST = 'localhost';
const PORT = 8080;
const DEV_PASSWORD = process.env.APP_DEV_PASSWORD || 'GebzeDev2026!';

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          raw: data,
          json: json,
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
  const arr = Array.isArray(raw) ? raw : [raw];
  for (const item of arr) {
    const parts = item.split(';')[0].split('=');
    if (parts.length >= 2) {
      cookies[parts[0].trim()] = parts.slice(1).join('=').trim();
    }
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
      headers: {
        'Content-Type': 'application/json',
      },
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

async function run() {
  console.log('===============================================================');
  console.log('GEBZE-EKYS Kritik İş Mantığı & Güvenlik Doğrulama Testi');
  console.log('===============================================================\n');

  // ADIM 1: Admin Girişi
  console.log('1. Admin oturumu açılıyor...');
  const admin = await login('admin', DEV_PASSWORD);
  if (!admin.user || !admin.user.username) {
    throw new Error('Admin girişi başarısız! HTTP: ' + admin.status);
  }
  console.log(`[OK] Admin oturumu açık: ${admin.user.fullName} (${admin.user.role})`);

  // ADIM 2: Zimmet Oluştur ve Vekaleten Onay Testi (Pozitif ve Negatif Senaryolar)
  console.log('\n2. Zimmet Akışı & Vekaleten Onay Test Ediliyor...');
  const assetsRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/assets?size=1',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(admin.cookies) },
  });
  const asset = assetsRes.json.items[0];
  console.log(`- Kullanılacak Varlık: ${asset.code} - ${asset.name}`);

  // Personel 2 (Müdürlük 1 - Özel Kalem / Ali Kaya) adına zimmet aç
  const createAssignRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/assignments',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
      },
    },
    {
      assetId: asset.id,
      personnelId: 2,
      note: 'İş mantığı vekaleten onay entegrasyon testi',
    }
  );

  const assignment = createAssignRes.json;
  console.log(`- Zimmet Oluşturuldu: ID ${assignment.id}, Belge: ${assignment.documentNo}, Sorumlu: ${assignment.assigneeName}`);

  // NEGATİF SENARYO 1: Saha personeli (STAFF - saha_personel) başka personelin zimmetini vekaleten onaylayamaz
  console.log('- Negatif Test 1: Saha personeli başka personelin zimmetini onaylamayı deniyor...');
  const staff = await login('saha_personel', DEV_PASSWORD);
  const staffNegRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assignments/${assignment.id}/accept`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': staff.csrfToken,
        Cookie: makeCookieHeader(staff.cookies),
      },
    },
    { notes: 'Yetkisiz personel onayı', onBehalfReason: 'Geçersiz vekalet' }
  );
  if (staffNegRes.status !== 403) {
    throw new Error(`[HATA] Saha personeli vekaleten onayı 403 dönmeliydi! Dönen: HTTP ${staffNegRes.status}`);
  }
  console.log(`  * [BAŞARILI] Saha personeli engellendi: HTTP ${staffNegRes.status}`);

  // NEGATİF SENARYO 2: Başka müdürlüğün yöneticisi (DEPT_MANAGER - fen_isleri_mudur) IDOR ile başka birimin zimmetini onaylayamaz
  console.log('- Negatif Test 2: Başka müdürlük amiri (Fen İşleri) Özel Kalem zimmetini onaylamayı deniyor...');
  const deptMgr = await login('fen_isleri_mudur', DEV_PASSWORD);
  const idorNegRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assignments/${assignment.id}/accept`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': deptMgr.csrfToken,
        Cookie: makeCookieHeader(deptMgr.cookies),
      },
    },
    { notes: 'Çapraz birim onayı', onBehalfReason: 'Yetkisiz müdür vekaleti' }
  );
  if (idorNegRes.status !== 403) {
    throw new Error(`[HATA] Çapraz müdürlük yöneticisi onayı 403 dönmeliydi! Dönen: HTTP ${idorNegRes.status}`);
  }
  console.log(`  * [BAŞARILI] Çapraz müdürlük yöneticisi (IDOR) engellendi: HTTP ${idorNegRes.status}`);

  // NEGATİF SENARYO 3: Gerekçesiz (onBehalfReason boş) vekaleten onay isteği
  console.log('- Negatif Test 3: Admin gerekçesiz vekaleten onay vermeyi deniyor...');
  const emptyReasonRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assignments/${assignment.id}/accept`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
      },
    },
    { notes: 'Gerekçe alanı boş bırakıldı', onBehalfReason: '   ' }
  );
  if (emptyReasonRes.status !== 400) {
    throw new Error(`[HATA] Gerekçesiz vekaleten onay 400 dönmeliydi! Dönen: HTTP ${emptyReasonRes.status}`);
  }
  console.log(`  * [BAŞARILI] Gerekçesiz onay engellendi: HTTP ${emptyReasonRes.status}`);

  // POZİTİF SENARYO: Admin geçerli gerekçeyle VEKALETEN ONAYLIYOR
  console.log('- Pozitif Test: Yönetici (admin), geçerli gerekçeyle vekaleten teslim onayı veriyor...');
  const acceptRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assignments/${assignment.id}/accept`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
        'X-Forwarded-For': '192.168.1.105', // Reverse proxy arkasındaki gerçek istemci IP
      },
    },
    {
      notes: 'Personel sahada görevli olduğu için birim amiri tarafından teslim alındı.',
      onBehalfReason: 'Personel saha görevi mazeretiyle birim amiri tarafından vekaleten onay',
    }
  );

  const accepted = acceptRes.json;
  console.log(`- Onay Sonucu: HTTP ${acceptRes.status}`);
  console.log(`  * acceptanceType: ${accepted.acceptanceType}`);
  console.log(`  * isOnBehalf: ${accepted.isOnBehalf}`);
  console.log(`  * approvedOnBehalfBy: ${accepted.approvedOnBehalfBy}`);
  console.log(`  * onBehalfReason: ${accepted.onBehalfReason}`);
  console.log(`  * digitalSignatureHash: ${accepted.digitalSignatureHash ? accepted.digitalSignatureHash.substring(0, 24) + '...' : 'YOK'}`);

  if (accepted.acceptanceType !== 'ON_BEHALF' || accepted.isOnBehalf !== 1 || !accepted.approvedOnBehalfBy) {
    throw new Error('[HATA] Vekaleten onay alanları beklenen formatta kaydedilmedi!');
  }
  console.log('[BAŞARILI] Vekaleten zimmet onayı ve denetim izi doğrulandı.');

  // POZİTİF SENARYO 2: Saha Personeli (STAFF - saha_personel) KENDİ Zimmetini DOĞRUDAN Onaylıyor
  console.log('- Pozitif Test 2: Saha personeli (saha_personel) kendi adına açılan zimmeti doğrudan teslim alıyor...');
  const createStaffAssignRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/assignments',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
      },
    },
    {
      assetId: asset.id,
      personnelId: 22, // Fatih Koç / saha_personel
      note: 'Personel doğrudan dijital teslim alma testi',
    }
  );
  const staffAssignment = createStaffAssignRes.json;
  console.log(`  * Personel Zimmeti Açıldı: ID ${staffAssignment.id}, Belge: ${staffAssignment.documentNo}, Sorumlu: ${staffAssignment.assigneeName}`);

  const staffDirectAcceptRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assignments/${staffAssignment.id}/accept`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': staff.csrfToken,
        Cookie: makeCookieHeader(staff.cookies),
      },
    },
    { notes: 'Cihaz sağlam ve eksiksiz olarak sahada teslim alındı.' }
  );

  if (staffDirectAcceptRes.status !== 200) {
    throw new Error(`[HATA] Personelin kendi zimmetini onaylaması 200 dönmeliydi! Dönen: HTTP ${staffDirectAcceptRes.status}`);
  }
  const staffAccepted = staffDirectAcceptRes.json;
  console.log(`  * [BAŞARILI] Personel kendi zimmetini onayladı: HTTP ${staffDirectAcceptRes.status}`);
  console.log(`    acceptanceType: ${staffAccepted.acceptanceType}, isOnBehalf: ${staffAccepted.isOnBehalf}, Hash: ${staffAccepted.digitalSignatureHash ? staffAccepted.digitalSignatureHash.substring(0, 24) + '...' : 'YOK'}`);
  if (staffAccepted.acceptanceType !== 'DIRECT' || staffAccepted.isOnBehalf !== 0) {
    throw new Error('[HATA] Personel doğrudan onayı DIRECT ve isOnBehalf=0 olmalıdır!');
  }

  // ADIM 3: Servis Katmanı Merkezi Alan Bazlı Diff Denetim İzi Testi
  console.log('\n3. Merkezi Alan Bazlı Diff (old_value_json / new_value_json) Test Ediliyor...');
  const beforeName = asset.name;
  const testNewName = beforeName + ' (Revize)';

  const updateRes = await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assets/${asset.id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
      },
    },
    {
      code: asset.code,
      name: testNewName,
      category: asset.category,
      departmentId: asset.departmentId,
      condition: 'İyi (Test)',
      estimatedValue: asset.estimatedValue,
      notes: 'Diff testi güncellemesi',
    }
  );

  console.log(`- Varlık Güncelleme Yanıtı: HTTP ${updateRes.status}`);

  // Audit loglarını sorgula
  const auditRes = await request({
    hostname: HOST,
    port: PORT,
    path: `/api/audit-logs?actionType=VARLIK_GUNCELLENDI&size=5`,
    method: 'GET',
    headers: { Cookie: makeCookieHeader(admin.cookies) },
  });

  const auditItems = auditRes.json.items || [];
  const updateLog = auditItems[0];

  if (!updateLog) {
    throw new Error('[HATA] system_audit_logs tablosunda VARLIK_GUNCELLENDI kaydı bulunamadı!');
  }

  console.log(`- Denetim Kaydı Bulundu: ID ${updateLog.id}, Action: ${updateLog.actionType}`);
  console.log(`  * old_value_json: ${updateLog.oldValueJson}`);
  console.log(`  * new_value_json: ${updateLog.newValueJson}`);

  if (!updateLog.oldValueJson || !updateLog.newValueJson) {
    throw new Error('[HATA] Diff JSON alanları boş geldi!');
  }
  console.log('[BAŞARILI] Servis katmanında otomatik alan bazlı diff üretimi ve loglama doğrulandı.');

  // Geri al
  await request(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/assets/${asset.id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': admin.csrfToken,
        Cookie: makeCookieHeader(admin.cookies),
      },
    },
    {
      code: asset.code,
      name: beforeName,
      category: asset.category,
      departmentId: asset.departmentId,
      condition: asset.condition,
      estimatedValue: asset.estimatedValue,
    }
  );

  // ADIM 4: Taşınmaz 2886 Kira, TÜFE & TAKBİS Doğrulama Testi
  console.log('\n4. Taşınmaz Modülü (2886 Kiralama, TÜFE ve TAKBİS) Test Ediliyor...');
  const realEstatesRes = await request({
    hostname: HOST,
    port: PORT,
    path: '/api/real-estates?size=1',
    method: 'GET',
    headers: { Cookie: makeCookieHeader(admin.cookies) },
  });

  const re = realEstatesRes.json.items[0];
  console.log(`- Taşınmaz Kaydı: ${re.code} - ${re.name}`);
  console.log(`  * cadastreStatus: ${re.cadastreStatus}`);
  console.log(`  * cpiIncreaseRate: %${re.cpiIncreaseRate}`);
  console.log(`  * isLeased: ${re.isLeased}`);

  if (!re.cadastreStatus || !re.cadastreStatus.includes('DOGRULANMADI')) {
    throw new Error('[HATA] cadastreStatus alanı DOGRULANMADI içermiyor!');
  }
  console.log('[BAŞARILI] Taşınmaz TAKBİS doğrulanmadı bayrağı ve 2886 alanları doğrulandı.');

  console.log('\n===============================================================');
  console.log('TÜM KRİTİK İŞ MANTIĞI VE MEVZUAT UYUMLULUK TESTLERİ BAŞARILI!');
  console.log('===============================================================');
}

run().catch((err) => {
  console.error('[TEST BAŞARISIZ]:', err);
  process.exit(1);
});
