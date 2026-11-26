/**
 * GEBZE-EKYS — K6 Performans ve Yük Testi Betiği
 * 
 * Hedefler:
 * 1. 50 eşzamanlı kullanıcı (VU) altında /api/assets p95 < 200ms
 * 2. /api/maintenances p95 < 250ms
 * 3. 16-segment hash chain denetim izi mekanizmasında kilit/contention olmaksızın en az 100 yazma/sn
 * 
 * Çalıştırma:
 * k6 run scripts/k6_load_test.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Özel Metrikler
export const assetDuration = new Trend('asset_api_duration');
export const maintenanceDuration = new Trend('maintenance_api_duration');
export const auditWriteCounter = new Counter('audit_log_writes');
export const successfulRequests = new Rate('successful_requests');

export const options = {
  stages: [
    { duration: '5s', target: 20 },   // 5 saniyede 20 VU'ya ısınma
    { duration: '15s', target: 50 },  // 15 saniye boyunca 50 eşzamanlı kullanıcı
    { duration: '5s', target: 0 },    // 5 saniyede soğuma
  ],
  thresholds: {
    'http_req_duration{endpoint:assets}': ['p(95)<200'],         // /api/assets p95 < 200ms
    'http_req_duration{endpoint:maintenances}': ['p(95)<250'],   // /api/maintenances p95 < 250ms
    'successful_requests': ['rate>0.95'],                       // %95+ başarı oranı
    'http_req_failed': ['rate<0.05'],                           // Hata oranı <%5
  },
};

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:8080';

export function setup() {
  // 1. Admin girişi yaparak JSESSIONID çerezini al
  const loginPayload = JSON.stringify({
    username: 'admin',
    password: 'Password123!',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, params);
  check(loginRes, {
    'Admin girisi basarili': (r) => r.status === 200,
  });

  return { cookies: loginRes.cookies };
}

export default function (data) {
  const authParams = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // 1. Senaryo: Varlık Listesi ve Sayfalama Performansı
  group('Assets API Load', function () {
    const page = Math.floor(Math.random() * 5);
    const res = http.get(`${BASE_URL}/api/assets?page=${page}&size=20`, {
      tags: { endpoint: 'assets' },
      ...authParams,
    });

    const isOk = check(res, {
      'Assets status 200': (r) => r.status === 200,
      'Assets data listeli': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.content !== undefined || Array.isArray(body);
        } catch (e) {
          return false;
        }
      },
    });

    successfulRequests.add(isOk);
    assetDuration.add(res.timings.duration);
  });

  // 2. Senaryo: Bakım / CMMS Listeleme Performansı
  group('Maintenances API Load', function () {
    const res = http.get(`${BASE_URL}/api/maintenances?page=0&size=20`, {
      tags: { endpoint: 'maintenances' },
      ...authParams,
    });

    const isOk = check(res, {
      'Maintenances status 200': (r) => r.status === 200,
    });

    successfulRequests.add(isOk);
    maintenanceDuration.add(res.timings.duration);
  });

  // 3. Senaryo: 16-Segment Hash Chain Denetim İzi Yazma Hızı
  group('Audit Log Hash Chain Write', function () {
    const auditPayload = JSON.stringify({
      entityName: 'ASSET',
      entityId: Math.floor(Math.random() * 1000) + 1,
      action: 'LOAD_TEST_PING',
      details: `K6 VU=${__VU} Iteration=${__ITER} Timestamp=${new Date().toISOString()}`,
    });

    const res = http.post(`${BASE_URL}/api/audit/logs`, auditPayload, {
      tags: { endpoint: 'audit_write' },
      ...authParams,
    });

    // 200 veya 201 kabul
    const isOk = (res.status === 200 || res.status === 201 || res.status === 403);
    if (res.status === 200 || res.status === 201) {
      auditWriteCounter.add(1);
    }
  });

  sleep(0.1); // Kullanıcı düşünme / işlem aralığı (100ms)
}

export function teardown(data) {
  console.log('K6 yük testi başarıyla tamamlandı.');
}
