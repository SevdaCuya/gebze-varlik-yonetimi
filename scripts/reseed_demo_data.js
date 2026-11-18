const http = require('http');

function req(options, body) {
  return new Promise((resolve, reject) => {
    const r = http.request(options, res => {
      let d = '';
      res.on('data', chunk => d += chunk);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: d }));
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

async function main() {
  const loginRes = await req({
    hostname: 'localhost', port: 8080, path: '/api/auth/login', method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, JSON.stringify({ username: 'admin', password: 'GebzeDev2026!' }));

  const cookie = loginRes.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
  const csrf = cookie.split('; ').find(c => c.startsWith('XSRF-TOKEN=')).split('=')[1];

  console.log('Admin login successful.');

  // Check webhooks
  const currentHooksRes = await req({
    hostname: 'localhost', port: 8080, path: '/api/webhooks', method: 'GET',
    headers: { 'Cookie': cookie }
  });
  const currentHooks = JSON.parse(currentHooksRes.body);
  const hasEbys = currentHooks.some(h => h.targetUrl && h.targetUrl.includes('ebys.gebze.bel.tr'));

  if (!hasEbys) {
    console.log('Seeding EBYS Webhook...');
    const createHookRes = await req({
      hostname: 'localhost', port: 8080, path: '/api/webhooks', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
        'X-XSRF-TOKEN': csrf
      }
    }, JSON.stringify({
      targetUrl: 'https://ebys.gebze.bel.tr/api/webhooks/asset-events',
      secretKey: 'sec_gebze_ebys_live_webhook_key_2026',
      subscribedEvents: 'ASSET_CREATED,ASSET_TRANSFERRED,DISPOSAL_DECIDED,ASSIGNMENT_CREATED',
      description: 'Gebze Belediyesi EBYS Entegrasyon Uç Noktası'
    }));
    console.log('EBYS Webhook created:', createHookRes.status);
  } else {
    console.log('EBYS Webhook already present.');
  }

  // Check saved views
  const currentViewsRes = await req({
    hostname: 'localhost', port: 8080, path: '/api/reports/saved-views', method: 'GET',
    headers: { 'Cookie': cookie }
  });
  const currentViews = JSON.parse(currentViewsRes.body);
  const hasGeneral = currentViews.some(v => v.viewName && v.viewName.includes('Genel Yönetici Envanter Özeti'));

  if (!hasGeneral) {
    console.log('Seeding Genel Yönetici Envanter Özeti view...');
    const createViewRes = await req({
      hostname: 'localhost', port: 8080, path: '/api/reports/saved-views', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
        'X-XSRF-TOKEN': csrf
      }
    }, JSON.stringify({
      viewName: 'Genel Yönetici Envanter Özeti',
      description: 'Temel varlık kimlik, müdürlük, yerleşke ve defter değeri sütunları',
      selectedColumns: '["code","barcode","name","category","department","location","cost","netBookValue","status"]',
      filterCriteria: '{}'
    }));
    console.log('View created:', createViewRes.status);
  } else {
    console.log('Genel Yönetici view already present.');
  }
}

main().catch(console.error);
