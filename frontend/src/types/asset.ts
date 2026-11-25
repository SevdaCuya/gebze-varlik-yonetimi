import { AssetMovement } from './movement';

export interface AssetComponent {
  id: number;
  assetId: number;
  componentType: string;
  componentName: string;
  slotOrPosition?: string;
  brandModel?: string;
  serialNumber?: string;
  capacityOrSpec?: string;
  status: 'AKTIF_TAKILI' | 'SOKULDU_DEPOYA' | 'YUKSELTILDI_ESKI' | 'ARIZALI_HURDA' | string;
  condition?: string;
  additionalCost?: number;
  installedAt?: string;
  installedBy?: string;
  removedAt?: string;
  notes?: string;
}

export interface AssetComponentHistory {
  id: number;
  assetId: number;
  componentId?: number;
  actionType: 'ILK_TANIM' | 'YUKSELTME_UPGRADE' | 'PARCA_DEGISIMI' | 'PARCA_EKLEME' | 'PARCA_SOKME' | 'ONARIM_REVIZYON' | string;
  componentType: string;
  slotOrPosition?: string;
  oldValue?: string;
  newValue?: string;
  oldPartDisposition?: string;
  costDelta?: number;
  reflectedToAssetValue?: boolean;
  maintenanceId?: number;
  assigneeAtTime?: string;
  performedBy?: string;
  performedAt?: string;
  reasonOrNotes?: string;
}

export interface AssetComponentRequest {
  componentType: string;
  componentName: string;
  slotOrPosition?: string;
  brandModel?: string;
  serialNumber?: string;
  capacityOrSpec?: string;
  condition?: string;
  additionalCost?: number;
  reflectToAssetValue?: boolean;
  createMaintenanceRecord?: boolean;
  notes?: string;
}

export interface AssetComponentUpgradeRequest {
  actionType?: string;
  newComponentName: string;
  newBrandModel?: string;
  newSerialNumber?: string;
  newCapacityOrSpec?: string;
  slotOrPosition?: string;
  newCondition?: string;
  oldPartDisposition?: string;
  costDelta?: number;
  reflectToAssetValue?: boolean;
  createMaintenanceRecord?: boolean;
  maintenanceId?: number;
  reasonOrNotes?: string;
}

export interface ComponentPresetItem {
  componentType: string;
  slotOrPosition: string;
  placeholderName: string;
  placeholderBrand: string;
}

export const COMPONENT_TYPE_OPTIONS: string[] = [
  'RAM / Bellek',
  'Depolama (SSD / Disk)',
  'İşlemci (CPU)',
  'Ekran Kartı (GPU)',
  'Anakart / Sistem Kartı',
  'Monitör / Ekran Paneli',
  'Batarya / Güç Adaptörü',
  'Ağ / Wi-Fi / Telsiz Modülü',
  'Drum / Toner / Baskı Ünitesi',
  'Kamera Lens / Sensör Modülü',
  'UPS / Jel Akü Grubu',
  'Motor / Pompa / Kompresör',
  'Lastik / Yürüyen Aksam Seti',
  'GPS / Araç Takip Cihazı',
  'Ek Ünite / Aksesuar / Aparat',
];

export const OLD_PART_DISPOSITION_OPTIONS: string[] = [
  'Bilgi İşlem / Teknik Yedek Parça Deposuna Alındı',
  'Merkez Ambara İade Edildi (Kullanılabilir)',
  'Arızalı / HEK Hurdaya Ayrıldı',
  'Başka Bir Demirbaş Cihaza Aktarıldı',
  'Garanti Kapsamında Yetkili Servise Teslim Edildi',
];

export function getPresetsForCategory(categoryName?: string): ComponentPresetItem[] {
  const cat = (categoryName || '').toLowerCase();
  if (
    cat.includes('bilgisayar') ||
    cat.includes('bilişim') ||
    cat.includes('laptop') ||
    cat.includes('sunucu') ||
    cat.includes('elektronik')
  ) {
    return [
      {
        componentType: 'RAM / Bellek',
        slotOrPosition: 'DIMM Slot 1',
        placeholderName: 'Örn: 8 GB DDR4 3200MHz (Sonradan 16/32 GB yükseltilebilir)',
        placeholderBrand: 'Örn: Kingston / Samsung / Crucial',
      },
      {
        componentType: 'Depolama (SSD / Disk)',
        slotOrPosition: 'M.2 NVMe Slot 1',
        placeholderName: 'Örn: 512 GB NVMe PCIe M.2 SSD',
        placeholderBrand: 'Örn: Samsung / WD / Kingston',
      },
      {
        componentType: 'İşlemci (CPU)',
        slotOrPosition: 'CPU Soketi',
        placeholderName: 'Örn: Intel Core i7-1365U / AMD Ryzen 7',
        placeholderBrand: 'Örn: Intel / AMD',
      },
      {
        componentType: 'Ekran Kartı (GPU)',
        slotOrPosition: 'PCIe / Dahili',
        placeholderName: 'Örn: NVIDIA RTX 3050 4GB / Intel Iris Xe',
        placeholderBrand: 'Örn: NVIDIA / Intel / AMD',
      },
    ];
  }
  if (cat.includes('araç') || cat.includes('makine') || cat.includes('jeneratör') || cat.includes('taşıt')) {
    return [
      {
        componentType: 'UPS / Jel Akü Grubu',
        slotOrPosition: 'Akü Yuvası',
        placeholderName: 'Örn: 12V 105Ah Ağır Hizmet Aküsü',
        placeholderBrand: 'Örn: Mutlu / İnci / Varta',
      },
      {
        componentType: 'Lastik / Yürüyen Aksam Seti',
        slotOrPosition: 'Ön & Arka Aks',
        placeholderName: 'Örn: 225/65 R16C Dört Mevsim Lastik Seti (4 Adet)',
        placeholderBrand: 'Örn: Michelin / Bridgestone / Lassa',
      },
      {
        componentType: 'GPS / Araç Takip Cihazı',
        slotOrPosition: 'Kokpit / OBD',
        placeholderName: 'Örn: Kurumsal Filo GPS & Telemetri Modülü',
        placeholderBrand: 'Örn: Arvento / Aselsan',
      },
    ];
  }
  if (cat.includes('yazıcı') || cat.includes('ofis') || cat.includes('fotokopi')) {
    return [
      {
        componentType: 'Drum / Toner / Baskı Ünitesi',
        slotOrPosition: 'Ana Baskı Yuvası',
        placeholderName: 'Örn: Yüksek Kapasiteli Lazer Drum & Fuser Ünitesi',
        placeholderBrand: 'Örn: HP / Canon / Kyocera',
      },
      {
        componentType: 'Ek Ünite / Aksesuar / Aparat',
        slotOrPosition: 'Alt Tepsi Modülü',
        placeholderName: 'Örn: 500 Sayfalık Ek A4/A3 Kağıt Besleme Tepsisi',
        placeholderBrand: 'Örn: OEM Üretici',
      },
    ];
  }
  return [
    {
      componentType: 'RAM / Bellek',
      slotOrPosition: 'Slot 1',
      placeholderName: 'Örn: 8 GB DDR4 RAM / Ana Modül',
      placeholderBrand: 'Örn: Kingston / OEM',
    },
    {
      componentType: 'Depolama (SSD / Disk)',
      slotOrPosition: 'Disk Yuvası 1',
      placeholderName: 'Örn: 512 GB SSD / Kayıt Ünitesi',
      placeholderBrand: 'Örn: Samsung / WD',
    },
    {
      componentType: 'Ekran Kartı (GPU)',
      slotOrPosition: 'Grafik Yuvası',
      placeholderName: 'Örn: 4 GB Harici Ekran Kartı / Görüntü Modülü',
      placeholderBrand: 'Örn: NVIDIA / OEM',
    },
  ];
}

export interface Asset {
  id: number;
  code: string;
  name: string;
  barcode?: string;
  tifCode?: string;
  category?: string;
  categoryId?: number;
  brandModel?: string;
  serialNumber?: string;
  unit?: string;
  location?: string;
  assignee?: string;
  status: string;
  condition?: string;
  acquisitionDate?: string;
  warrantyEndDate?: string;
  estimatedValue?: number;
  supplier?: string;
  notes?: string;
  updatedAt?: string;
  departmentId?: number;
  departmentName?: string;
  subUnitId?: number;
  subUnitName?: string;
  buildingId?: number;
  buildingName?: string;
  floorId?: number;
  floorName?: string;
  roomId?: number;
  roomNumber?: string;
  roomName?: string;
  roomQrCode?: string;
  categoryName?: string;
  lifecycleStatus?: string;
  isActive?: number;
  specifications?: string;
}

export interface AssetRequest {
  code?: string;
  tifCode?: string;
  barcode?: string;
  name: string;
  category: string;
  brandModel?: string;
  serialNumber?: string;
  unit?: string;
  location?: string;
  assignee?: string;
  status?: string;
  condition?: string;
  acquisitionDate?: string;
  warrantyEndDate?: string;
  estimatedValue?: number;
  supplier?: string;
  notes?: string;
  departmentId?: number;
  subUnitId?: number;
  buildingId?: number;
  floorId?: number;
  roomId?: number;
  categoryId?: number;
  initialComponents?: AssetComponentRequest[];
}

export interface TransferRequest {
  buildingId?: number;
  floorId?: number;
  roomId?: number;
  departmentId?: number;
  subUnitId?: number;
  note?: string;
}

export interface TransitionRequest {
  targetStatus: string;
  reason: string;
}

export interface AssetDetailResponse {
  asset: Asset;
  movements?: AssetMovement[];
  assignments?: unknown[];
  maintenances?: unknown[];
  availableTransitions?: string[];
  components?: AssetComponent[];
  componentHistory?: AssetComponentHistory[];
}

export const LIFECYCLE_STATUS_LABELS: Record<string, string> = {
  SATIN_ALINDI: 'Satın Alındı',
  KAYDEDILDI: 'Kaydedildi (Ambar)',
  ZIMMETLENDI: 'Zimmetlendi',
  KULLANIMDA: 'Kullanımda (Ortak)',
  BAKIMDA: 'Bakımda',
  PASIF_ASKIDA: 'Pasif / Askıda',
  HURDAYA_AYRILDI: 'Hurdaya Ayrıldı (HEK)',
  DEVREDILDI: 'Devredildi',
  BAGISLANDI: 'Bağışlandı',
  SATILDI: 'Satıldı',
  ZAYIAT_CALINMA: 'Zayiat / Çalınma',
};

export interface AssetDossier {
  // Backend flat fields
  assetId?: number;
  code?: string;
  name?: string;
  categoryName?: string;
  departmentName?: string;
  buildingName?: string;
  roomName?: string;
  barcode?: string;
  serialNumber?: string;
  brand?: string;
  model?: string;
  cost?: number;
  purchaseDate?: string;
  supplier?: string;
  lifecycleStatus?: string;
  status?: string;
  assignedPersonnelName?: string;
  assignedPersonnelTitle?: string;
  assignedDate?: string;
  legalDisclaimer?: string;

  // Optional nested asset fallback
  asset?: Asset;

  assignments: Array<{
    id: number;
    personnelId?: number;
    personnelName: string;
    departmentName?: string;
    personnelTc?: string;
    assignedAt?: string;
    returnedAt?: string;
    startDate?: string;
    endDate?: string;
    status: string;
    returnNote?: string;
    note?: string;
    notes?: string;
  }>;
  maintenances: Array<{
    id: number;
    maintenanceType: string;
    issueDescription?: string;
    solutionDescription?: string;
    description?: string;
    cost: number;
    status?: string;
    completedAt?: string;
    startDate?: string;
    completionDate?: string;
    resolutionNotes?: string;
  }>;
  movements: Array<{
    id: number;
    movementType: string;
    fromLocation?: string;
    toLocation?: string;
    movedAt: string;
    notes?: string;
  }>;
  components?: AssetComponent[];
  componentHistory?: AssetComponentHistory[];
  depreciation?: {
    acquisitionDate: string;
    usefulLifeYears: number;
    annualRatePercent: number;
    accumulatedDepreciation: number;
    netBookValue: number;
  };
  dataQualityChecklist?: {
    hasSerialNumber: boolean;
    hasBarcode: boolean;
    hasBrandModel: boolean;
    hasLocation: boolean;
    hasActiveAssignment: boolean;
    isComplete: boolean;
  };
  disclaimer?: string;
}
