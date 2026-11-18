const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const matrixPath = path.join(rootDir, 'docs', 'yetki-matrisi.json');
const openapiJsonPath = path.join(rootDir, 'docs', 'openapi.json');
const openapiYamlPath = path.join(rootDir, 'docs', 'openapi.yaml');

const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));

// Tag eşleştirme haritası
function getTagForController(controller, pathStr) {
  if (controller.includes('Asset')) return 'Demirbaş ve Varlık Yönetimi';
  if (controller.includes('Assignment')) return 'Zimmet ve Dijital Tutanak';
  if (controller.includes('RealEstate')) return 'Taşınmaz ve Kadastro Envanteri';
  if (controller.includes('Stock')) return 'Depo, Stok ve TİF Yönetimi';
  if (controller.includes('Hierarchy') || controller.includes('Department') || controller.includes('Location')) return 'Kurumsal Hiyerarşi ve Konum';
  if (controller.includes('Maintenance')) return 'Bakım, Onarım ve İş Emirleri';
  if (controller.includes('Fleet')) return 'Filo ve Araç Yönetimi';
  if (controller.includes('Counting') || controller.includes('AuditReport')) return 'Fiziksel Sayım ve Kontrol';
  if (controller.includes('User') || controller.includes('Auth') || controller.includes('Security')) return 'Kullanıcı ve Güvenlik Yönetimi';
  if (controller.includes('Approval')) return 'Dört Göz Onay Süreçleri';
  if (controller.includes('Report') || controller.includes('Dashboard')) return 'Raporlama ve Gösterge Paneli';
  if (controller.includes('Movement')) return 'Varlık Hareketleri ve Transfer';
  if (controller.includes('Document') || controller.includes('Dossier')) return 'Belge ve Evrak Arşivi';
  if (controller.includes('Category')) return 'Varlık Kategorileri';
  if (controller.includes('Enterprise')) return 'Kurumsal Entegrasyon ve Uyarılar';
  return 'Genel Operasyonel Servisler';
}

const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'T.C. Gebze Belediyesi Kurumsal Varlık ve Kaynak Yönetim Sistemi (GEBZE-EKYS) API',
    description: 'T.C. Gebze Belediyesi bünyesindeki taşınır, taşınmaz, araç, stok, zimmet ve dört göz onay akışlarını yöneten kurumsal RESTful API şartnamesi.\n\n* **Mevzuat Uyumu**: 5018 Sayılı Kamu Malî Yönetimi Kanunu, Taşınır Mal Yönetmeliği ve 2886 Sayılı Devlet İhale Kanunu ilkelerine uygun hazırlanmıştır.\n* **Güvenlik Mimarisi**: Çift taraflı CSRF koruması, Rol Tabanlı Erişim Kontrolü (RBAC), Deny-by-default ve IDOR/BOLA müdürlük izolasyonu uygulanmaktadır.',
    version: '0.1.0',
    contact: {
      name: 'Gebze Belediyesi Bilgi İşlem Müdürlüğü',
      email: 'bilgiislem@gebze.bel.tr',
      url: 'https://www.gebze.bel.tr'
    }
  },
  servers: [
    {
      url: 'http://localhost:8080',
      description: 'Yerel Geliştirme Ortamı (Oracle 23ai Free)'
    },
    {
      url: 'https://varlik.gebze.bel.tr',
      description: 'Canlı Belediye İntranet Sunucusu (Oracle 19c Enterprise)'
    }
  ],
  security: [
    {
      cookieAuth: [],
      csrfToken: []
    }
  ],
  tags: [
    { name: 'Demirbaş ve Varlık Yönetimi', description: 'Taşınır varlık kayıt, sorgulama, güncelleme ve silme operasyonları' },
    { name: 'Zimmet ve Dijital Tutanak', description: 'Personel zimmet teslimi, doğrudan/vekaleten onay, iade ve TMY tutanakları' },
    { name: 'Taşınmaz ve Kadastro Envanteri', description: '5393 ve 2886 sayılı kanun kapsamında taşınmaz, kira ve TAKBİS yönetimi' },
    { name: 'Depo, Stok ve TİF Yönetimi', description: 'Sarf malzeme giriş-çıkışları, asgari stok seviyesi ve TİF sarf fişi dökümü' },
    { name: 'Kurumsal Hiyerarşi ve Konum', description: 'Müdürlükler, alt birimler, binalar, katlar ve odalar' },
    { name: 'Dört Göz Onay Süreçleri', description: 'Harcama yetkilisi ve gerçekleştirme görevlisi onay iş akışları' },
    { name: 'Bakım, Onarım ve İş Emirleri', description: 'Varlık arıza bildirimi, servis süreci ve tamamlanma tutanakları' },
    { name: 'Filo ve Araç Yönetimi', description: 'Hizmet araçları, iş makineleri, görev kayıtları ve KM takibi' },
    { name: 'Fiziksel Sayım ve Kontrol', description: 'Kamera ve el terminali barkod okutma, mutabakat ve döküm cetveli' },
    { name: 'Kullanıcı ve Güvenlik Yönetimi', description: 'Oturum açma/kapama, şifre politikası, rol atama ve hesap kilit açma' },
    { name: 'Raporlama ve Gösterge Paneli', description: 'Amortisman, envanter özetleri, KPI metrikleri ve CSV/Excel dışa aktarımı' },
    { name: 'Varlık Hareketleri ve Transfer', description: 'Konum transferi ve tarihsel hareket kütüğü' },
    { name: 'Belge ve Evrak Arşivi', description: 'Varlık dosyaları, faturalar ve resmi tutanak ekleri' },
    { name: 'Varlık Kategorileri', description: 'Kurumsal kategori tanımları ve faydalı ömür tablosu' },
    { name: 'Kurumsal Entegrasyon ve Uyarılar', description: 'Sistem uyarıları ve denetim log sorguları' }
  ],
  paths: {},
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'JSESSIONID',
        description: 'Güvenli HTTP-Only oturum çerezi'
      },
      csrfToken: {
        type: 'apiKey',
        in: 'header',
        name: 'X-XSRF-TOKEN',
        description: 'Çift taraflı CSRF koruma belirteci'
      }
    }
  }
};

// 111 uç noktayı path objesine ekle
for (const ep of matrix) {
  // Path değişken formatını dönüştür (örn: /api/assets/{id})
  const openApiPath = ep.path;
  if (!openapi.paths[openApiPath]) {
    openapi.paths[openApiPath] = {};
  }

  const method = ep.httpMethod.toLowerCase();
  const tag = getTagForController(ep.controller, ep.path);

  // Path parametrelerini çıkar (örn: {id})
  const pathParams = [];
  const matches = openApiPath.match(/\{([a-zA-Z0-9_]+)\}/g);
  if (matches) {
    for (const m of matches) {
      const paramName = m.replace(/[{}]/g, '');
      pathParams.push({
        name: paramName,
        in: 'path',
        required: true,
        schema: { type: paramName.toLowerCase().includes('id') ? 'integer' : 'string' },
        description: `${paramName} parametresi`
      });
    }
  }

  const responses = {
    '200': { description: 'İşlem başarılı' },
    '401': { description: 'Kimlik doğrulama başarısız (Geçersiz oturum)' },
    '403': { description: 'Yetkisiz erişim (Rol yetersiz veya müdürlük izolasyonu engeli)' },
    '404': { description: 'İlgili kaynak bulunamadı' }
  };

  if (ep.csrfRequired) {
    responses['403'] = { description: 'Erişim engellendi (Rol yetersiz veya CSRF token geçersiz)' };
  }

  const operation = {
    tags: [tag],
    summary: `${ep.methodName} (${ep.httpMethod} ${ep.path})`,
    description: `${ep.description}\n\n* **Kontrol Eden**: \`${ep.controller}.${ep.methodName}\`\n* **Yetki Kuralı**: ${ep.scopeRule}\n* **İzin Verilen Roller**: ${Object.entries(ep.expectedResults).filter(([r, code]) => code === 200).map(([r]) => r).join(', ')}`,
    operationId: `${ep.httpMethod.toLowerCase()}_${ep.controller}_${ep.methodName}_${ep.id}`,
    parameters: pathParams.length > 0 ? pathParams : undefined,
    responses
  };

  if (['post', 'put', 'patch'].includes(method)) {
    operation.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            description: `${ep.methodName} istek gövdesi`
          }
        }
      }
    };
  }

  openapi.paths[openApiPath][method] = operation;
}

// JSON olarak kaydet
fs.writeFileSync(openapiJsonPath, JSON.stringify(openapi, null, 2), 'utf8');
console.log(`[OK] openapi.json üretildi: ${Object.keys(openapi.paths).length} path, ${matrix.length} operasyon`);

// YAML dönüştürücü (Basit ve temiz)
function toYaml(obj, indent = 0) {
  const pad = ' '.repeat(indent);
  if (obj === null || obj === undefined) return 'null\n';
  if (typeof obj === 'string') {
    if (obj.includes('\n')) {
      return `|\n${obj.split('\n').map(l => pad + '  ' + l).join('\n')}\n`;
    }
    if (obj.includes(':') || obj.includes('#') || obj.includes('"') || obj.includes("'") || obj.startsWith('@') || obj === '') {
      return `"${obj.replace(/"/g, '\\"')}"\n`;
    }
    return `${obj}\n`;
  }
  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return `${obj}\n`;
  }
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]\n';
    let res = '\n';
    for (const item of obj) {
      if (typeof item === 'object' && item !== null) {
        const itemYaml = toYaml(item, indent + 2);
        res += `${pad}- ${itemYaml.trimStart()}`;
      } else {
        res += `${pad}- ${toYaml(item, indent).trimStart()}`;
      }
    }
    return res;
  }
  if (typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}\n';
    let res = indent === 0 ? '' : '\n';
    for (const key of keys) {
      const val = obj[key];
      if (val === undefined) continue;
      const formattedKey = (key.includes('/') || key.includes('{')) ? `"${key}"` : key;
      const valYaml = toYaml(val, indent + 2);
      res += `${pad}${formattedKey}: ${valYaml.trimStart()}`;
    }
    return res;
  }
  return String(obj) + '\n';
}

const yamlContent = toYaml(openapi);
fs.writeFileSync(openapiYamlPath, yamlContent, 'utf8');
console.log(`[OK] openapi.yaml üretildi: ${fs.statSync(openapiYamlPath).size} bayt`);
