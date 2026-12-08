import type { Page, Route } from '@playwright/test';

const ADMIN_SESSION = {
  id: 1,
  username: 'admin',
  fullName: 'Sistem Yöneticisi',
  email: 'bilgiislem@gebze.bel.tr',
  role: 'ADMIN',
  departmentId: 1,
  personnelId: 1,
  mustChangePassword: false,
  sessionId: 'mock-session-2026',
};

const SAMPLE_ASSETS = [
  {
    id: 101,
    code: 'DEMO-VRK-001',
    name: 'HP EliteBook 840 G10 Dizüstü Bilgisayar',
    barcode: 'GBZ-869000101',
    tifCode: '255.02.01',
    category: 'Bilgisayar & Sunucu',
    categoryId: 1,
    brandModel: 'HP EliteBook 840 G10',
    serialNumber: '5CD4120K9L',
    unit: 'Bilgi İşlem Müdürlüğü',
    departmentId: 1,
    departmentName: 'Bilgi İşlem Müdürlüğü',
    buildingName: 'Ana Hizmet Binası',
    floorName: '2. Kat',
    roomNumber: '204',
    assignee: 'Ahmet Yılmaz',
    status: 'Aktif / Zimmetli',
    lifecycleStatus: 'ZIMMETLENDI',
    condition: 'Çok İyi',
    acquisitionDate: '2025-03-14',
    warrantyEndDate: '2028-03-14',
    estimatedValue: 48500,
    supplier: 'DMO / Teknoloji A.Ş.',
  },
  {
    id: 102,
    code: 'DEMO-VRK-002',
    name: 'Dell PowerEdge R750 Rack Sunucu',
    barcode: 'GBZ-869000102',
    tifCode: '255.02.02',
    category: 'Bilgisayar & Sunucu',
    categoryId: 1,
    brandModel: 'Dell PowerEdge R750',
    serialNumber: 'SRV-998812',
    unit: 'Bilgi İşlem Müdürlüğü',
    departmentId: 1,
    departmentName: 'Bilgi İşlem Müdürlüğü',
    buildingName: 'Ana Hizmet Binası',
    floorName: 'Bodrum Kat',
    roomNumber: '002',
    status: 'Kullanımda',
    lifecycleStatus: 'KULLANIMDA',
    condition: 'Çok İyi',
    acquisitionDate: '2024-11-05',
    warrantyEndDate: '2029-11-05',
    estimatedValue: 325000,
    supplier: 'DMO Bilişim',
  },
  {
    id: 103,
    code: 'DEMO-VRK-003',
    name: 'Kyocera TaskAlfa 4054ci Fotokopi',
    barcode: 'GBZ-869000103',
    tifCode: '255.03.04',
    category: 'Yazıcı & Çevre Birimi',
    categoryId: 2,
    brandModel: 'Kyocera 4054ci',
    serialNumber: 'KYC-552301',
    unit: 'Yazı İşleri Müdürlüğü',
    departmentId: 2,
    departmentName: 'Yazı İşleri Müdürlüğü',
    buildingName: 'Ana Hizmet Binası',
    floorName: '1. Kat',
    roomNumber: '108',
    status: 'Bakımda',
    lifecycleStatus: 'BAKIMDA',
    condition: 'İyi',
    acquisitionDate: '2023-06-20',
    warrantyEndDate: '2026-06-20',
    estimatedValue: 94200,
    supplier: 'Kocaeli Büro Sistemleri',
  },
  {
    id: 104,
    code: 'DEMO-VRK-004',
    name: 'Lenovo ThinkVision P27h Monitör',
    barcode: 'GBZ-869000104',
    tifCode: '255.02.05',
    category: 'Bilgisayar & Sunucu',
    categoryId: 1,
    brandModel: 'Lenovo P27h-30',
    serialNumber: 'LNV-772145',
    unit: 'Mali Hizmetler Müdürlüğü',
    departmentId: 3,
    departmentName: 'Mali Hizmetler Müdürlüğü',
    buildingName: 'Ek Hizmet Binası',
    floorName: '3. Kat',
    roomNumber: '312',
    status: 'Depoda Bekleyen',
    lifecycleStatus: 'KAYDEDILDI',
    condition: 'Çok İyi',
    acquisitionDate: '2025-09-01',
    warrantyEndDate: '2028-09-01',
    estimatedValue: 16800,
    supplier: 'DMO',
  },
];

const SAMPLE_PERSONNEL = [
  {
    id: 1,
    registrationNumber: 'SCL-1042',
    firstName: 'Ahmet',
    lastName: 'Yılmaz',
    fullName: 'Ahmet Yılmaz',
    title: 'Kıdemli Yazılım Mühendisi',
    departmentId: 1,
    departmentName: 'Bilgi İşlem Müdürlüğü',
    phone: '0262 642 06 10',
    email: 'ahmet.yilmaz@gebze.bel.tr',
    activeAssignmentCount: 3,
  },
  {
    id: 2,
    registrationNumber: 'SCL-1088',
    firstName: 'Elif',
    lastName: 'Kaya',
    fullName: 'Elif Kaya',
    title: 'Taşınır Kayıt Yetkilisi',
    departmentId: 3,
    departmentName: 'Mali Hizmetler Müdürlüğü',
    phone: '0262 642 06 45',
    email: 'elif.kaya@gebze.bel.tr',
    activeAssignmentCount: 1,
  },
];

const SAMPLE_DASHBOARD = {
  totalAssets: 16460,
  totalBuildings: 12,
  totalDepartments: 18,
  totalSubUnits: 42,
  totalFloors: 36,
  totalRooms: 284,
  activeCount: 13181,
  inStorageCount: 3276,
  maintenanceCount: 3,
  inactiveCount: 148,
  totalEstimatedValue: 184560250,
  agingAssetsCount: 412,
  pendingApprovalsCount: 4,
  auditComplianceRate: 97.4,
  byCategory: [
    { name: 'Bilgisayar & Sunucu', count: 5420, totalValue: 74500000 },
    { name: 'Büro Mobilyaları', count: 4890, totalValue: 28400000 },
    { name: 'Araç & İş Makinesi', count: 310, totalValue: 59100000 },
    { name: 'Yazıcı & Çevre Birimi', count: 1840, totalValue: 12560250 },
  ],
  byStatus: { Aktif: 13181, Depoda: 3276, Bakımda: 3 },
  byCondition: { 'Çok İyi': 9800, İyi: 5200, Orta: 1200, Arızalı: 260 },
  lifecycleDistribution: [
    { status: 'ZIMMETLENDI', count: 11240, totalValue: 92400000 },
    { status: 'KULLANIMDA', count: 1941, totalValue: 34200000 },
    { status: 'KAYDEDILDI', count: 3120, totalValue: 41200000 },
    { status: 'BAKIMDA', count: 159, totalValue: 3800000 },
  ],
  acquisitionTrends: [
    { year: '2022', count: 2450, totalValue: 28500000 },
    { year: '2023', count: 3180, totalValue: 41200000 },
    { year: '2024', count: 4920, totalValue: 61800000 },
    { year: '2025', count: 5910, totalValue: 53060250 },
  ],
  unitSummaries: [
    {
      id: 1,
      code: 'BIM',
      name: 'Bilgi İşlem Müdürlüğü',
      managerName: 'Murat Demir',
      totalCount: 3420,
      activeCount: 2890,
      storageCount: 528,
      maintenanceCount: 2,
      totalValue: 62400000,
    },
    {
      id: 2,
      code: 'FEN',
      name: 'Fen İşleri Müdürlüğü',
      managerName: 'Hasan Çelik',
      totalCount: 2810,
      activeCount: 2410,
      storageCount: 399,
      maintenanceCount: 1,
      totalValue: 54120000,
    },
  ],
  buildingsDistribution: [
    { id: 1, code: 'ANA', name: 'Ana Hizmet Binası', type: 'Yönetim', roomCount: 140, assetCount: 7850 },
    { id: 2, code: 'EK1', name: 'Ek Hizmet Binası', type: 'Hizmet', roomCount: 84, assetCount: 4210 },
  ],
  topRooms: [
    { roomId: 1, roomNumber: '204', roomName: 'Sistem Odası', roomType: 'Sunucu', buildingName: 'Ana Hizmet Binası', assetCount: 248 },
  ],
  warrantyAlerts: [
    { id: 103, code: 'DEMO-VRK-003', name: 'Kyocera TaskAlfa 4054ci Fotokopi', unit: 'Yazı İşleri Müdürlüğü', location: 'Oda 108', warrantyEndDate: '2026-06-20' },
  ],
  conditionAlerts: [
    { id: 103, code: 'DEMO-VRK-003', name: 'Kyocera TaskAlfa 4054ci Fotokopi', unit: 'Yazı İşleri Müdürlüğü', location: 'Oda 108', condition: 'Arızalı' },
  ],
  recentMovements: [],
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });

export async function setupMockApiRoutes(page: Page, startAuthenticated = true): Promise<void> {
  let authed = startAuthenticated;

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;

    if (pathname === '/api/auth/me') {
      return authed ? json(route, ADMIN_SESSION) : json(route, { message: 'Unauthorized' }, 401);
    }
    if (pathname === '/api/auth/login') {
      authed = true;
      return json(route, ADMIN_SESSION);
    }
    if (pathname === '/api/auth/logout') {
      authed = false;
      return json(route, { status: 'ok', message: 'Çıkış yapıldı' });
    }
    if (pathname === '/api/dashboard') {
      return json(route, SAMPLE_DASHBOARD);
    }
    if (pathname === '/api/alerts') {
      return json(route, { items: [], total: 0 });
    }
    if (pathname === '/api/reports/data-quality') {
      return json(route, {
        totalAssets: 16460,
        qualityScore: 96,
        totalIssues: 2,
        missingSerialNumberCount: 1,
        unassignedActiveCount: 1,
        duplicateSerialCount: 0,
        zeroCostCount: 0,
        missingLocationCount: 0,
        missingCategoryCount: 0,
        issues: [
          {
            assetId: 104,
            assetCode: 'DEMO-VRK-004',
            assetName: 'Lenovo ThinkVision P27h Monitör',
            issueType: 'ZIMMETSIZ_AKTIF',
            issueSeverity: 'HIGH',
            description: 'Aktif kayıtta zimmet bilgisi eksik',
            departmentName: 'Mali Hizmetler Müdürlüğü',
          },
        ],
      });
    }
    if (pathname === '/api/assets/101') {
      return json(route, {
        asset: SAMPLE_ASSETS[0],
        movements: [
          {
            id: 1,
            assetId: 101,
            assetCode: 'DEMO-VRK-001',
            assetName: SAMPLE_ASSETS[0].name,
            type: 'ZIMMET',
            typeLabel: 'Personel Zimmeti',
            fromLocation: 'Merkez Ambar',
            toLocation: 'Ana Hizmet Binası / Oda 204',
            performedBy: 'Sistem Yöneticisi',
            note: 'İlk kurulum teslimi',
            timestamp: '2025-03-14T10:30:00Z',
          },
        ],
        assignments: [],
        maintenances: [],
        availableTransitions: ['BAKIMDA', 'KAYDEDILDI'],
        components: [
          {
            id: 1,
            assetId: 101,
            componentType: 'RAM / Bellek',
            componentName: '32 GB DDR5 5200MHz',
            slotOrPosition: 'Slot 1-2',
            status: 'AKTIF_TAKILI',
          },
        ],
        componentHistory: [],
      });
    }
    if (pathname === '/api/assets/101/dossier') {
      return json(route, {
        assetId: 101,
        code: 'DEMO-VRK-001',
        name: SAMPLE_ASSETS[0].name,
        assignedPersonnelName: 'Ahmet Yılmaz',
        assignments: [
          {
            id: 11,
            personnelId: 1,
            personnelName: 'Ahmet Yılmaz',
            departmentName: 'Bilgi İşlem Müdürlüğü',
            assignedAt: '2025-03-14',
            status: 'AKTIF',
          },
        ],
        maintenances: [
          {
            id: 21,
            maintenanceType: 'Periyodik Bakım',
            issueDescription: 'BIOS ve termal bakım kontrolü',
            cost: 1250,
            status: 'TAMAMLANDI',
            completedAt: '2025-11-10',
          },
        ],
        movements: [],
        depreciation: {
          acquisitionDate: '2025-03-14',
          usefulLifeYears: 5,
          annualRatePercent: 20,
          accumulatedDepreciation: 9700,
          netBookValue: 38800,
        },
        dataQualityChecklist: {
          hasSerialNumber: true,
          hasBarcode: true,
          hasBrandModel: true,
          hasLocation: true,
          hasActiveAssignment: true,
          isComplete: true,
        },
      });
    }
    if (pathname === '/api/assets') {
      return json(route, {
        items: SAMPLE_ASSETS,
        total: SAMPLE_ASSETS.length,
        page: 0,
        size: 20,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      });
    }
    if (pathname === '/api/personnel') {
      return json(route, {
        items: SAMPLE_PERSONNEL,
        total: SAMPLE_PERSONNEL.length,
        page: 0,
        size: 20,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      });
    }
    if (pathname === '/api/assignments') {
      return json(route, {
        items: [
          {
            id: 1,
            documentNo: 'ZMT-2026-0041',
            assetId: 101,
            assetCode: 'DEMO-VRK-001',
            assetName: SAMPLE_ASSETS[0].name,
            assigneeName: 'Ahmet Yılmaz',
            unit: 'Bilgi İşlem Müdürlüğü',
            location: 'Oda 204',
            assignedAt: '2025-03-14',
            status: 'AKTIF',
          },
        ],
        total: 1,
        page: 0,
        size: 20,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      });
    }
    if (pathname === '/api/audit-logs') {
      return json(route, {
        items: [
          {
            id: 9001,
            actionType: 'ASSET_UPDATED',
            entityType: 'ASSET',
            entityId: '101',
            actorUsername: 'admin',
            actorName: 'Sistem Yöneticisi',
            ipAddress: '10.20.1.15',
            description: 'DEMO-VRK-001 varlığının zimmet ve durum bilgisi güncellendi.',
            createdAt: '2026-04-12T09:15:00Z',
            oldValueJson: JSON.stringify({ lifecycleStatus: 'KAYDEDILDI', assignee: '' }),
            newValueJson: JSON.stringify({ lifecycleStatus: 'ZIMMETLENDI', assignee: 'Ahmet Yılmaz' }),
          },
        ],
        nextCursor: null,
        hasMore: false,
        size: 50,
      });
    }
    if (pathname === '/api/departments') {
      return json(route, [
        { id: 1, code: 'BIM', name: 'Bilgi İşlem Müdürlüğü' },
        { id: 2, code: 'YAZ', name: 'Yazı İşleri Müdürlüğü' },
        { id: 3, code: 'MAL', name: 'Mali Hizmetler Müdürlüğü' },
      ]);
    }
    if (pathname === '/api/categories') {
      return json(route, [
        { id: 1, name: 'Bilgisayar & Sunucu' },
        { id: 2, name: 'Yazıcı & Çevre Birimi' },
      ]);
    }
    if (pathname === '/api/buildings' || pathname === '/api/floors' || pathname === '/api/rooms' || pathname === '/api/sub-units') {
      return json(route, []);
    }
    if (pathname === '/api/reports/depreciation' || pathname === '/api/reports/form13' || pathname === '/api/reports/disposal') {
      return json(route, []);
    }
    if (pathname === '/api/documents') {
      return json(route, { items: [], total: 0, page: 0, size: 50, totalPages: 1, hasNext: false, hasPrevious: false });
    }

    return json(route, { items: [], total: 0, page: 0, size: 20, totalPages: 0, hasNext: false, hasPrevious: false });
  });
}
