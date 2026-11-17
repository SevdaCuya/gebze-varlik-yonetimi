export interface InventoryAudit {
  id: number;
  auditCode: string;
  title: string;
  buildingId?: number | null;
  departmentId?: number | null;
  scopeDescription?: string | null;
  totalExpected: number;
  totalScanned: number;
  totalMissing: number;
  totalExcess: number;
  status: string; // 'PLANLANDI' | 'DEVAM_EDIYOR' | 'TAMAMLANDI'
  startedAt?: string | null;
  completedAt?: string | null;
  leadAuditor: string;
  notes?: string | null;
}

export interface AuditScan {
  id: number;
  auditId: number;
  assetId?: number | null;
  assetCode: string;
  assetName: string;
  expectedLocation?: string | null;
  scannedLocation: string;
  matchStatus: string; // 'ESLESTI' | 'FARKLI_ODA' | 'TANIMSIZ'
  scannedAt: string;
  scannedBy: string;
  notes?: string | null;
}

export interface AuditScanResult {
  status: string;
  matchStatus: 'DOGRU_KONUM' | 'FARKLI_KONUMDA' | 'FAZLA_KAYITSIZ' | string;
  scanId?: number | null;
  assetCode: string;
  assetName: string;
  expectedLocation?: string | null;
  scannedLocation: string;
  message: string;
}

export interface AuditReconciliationSummary {
  auditId: number;
  auditCode: string;
  title: string;
  totalExpected: number;
  totalScanned: number;
  totalMatched: number;
  totalDifferentLocation: number;
  totalExcess: number;
  totalMissing: number;
  completionRate: number;
  missingAssets: Array<{
    id: number;
    code: string;
    name: string;
    barcode?: string;
    location: string;
    department: string;
  }>;
}

export interface SystemAuditLog {
  id: number;
  actionType: string;
  entityType?: string | null;
  entityId?: string | null;
  actorUsername: string;
  actorName: string;
  ipAddress?: string | null;
  description: string;
  createdAt: string;
  oldValueJson?: string | null;
  newValueJson?: string | null;
}

export interface AuditFullReport {
  auditId: number;
  auditCode: string;
  title: string;
  status: string;
  statusLabel: string;
  departmentName?: string;
  roomNumber?: string;
  roomName?: string;
  leadAuditor: string;
  startedAt?: string;
  completedAt?: string;
  totalExpected: number;
  totalScanned: number;
  totalMatched: number;
  totalDifferentLocation: number;
  totalMissing: number;
  totalExcess: number;
  completionRate: number;
  disclaimer: string;
  scans: Array<{
    id: number;
    assetCode: string;
    assetName: string;
    scannedLocation: string;
    expectedLocation?: string;
    matchStatus: string;
    scanSource: string;
    scannedBy: string;
    scannedAt: string;
  }>;
  missingAssets: Array<{
    assetId: number;
    assetCode: string;
    assetName: string;
    barcode?: string;
    expectedLocation: string;
    assignedPersonnel?: string;
  }>;
  excessAssets: Array<{
    assetCode: string;
    assetName: string;
    scannedLocation: string;
    scanSource: string;
    scannedBy: string;
    scannedAt: string;
  }>;
  committee: Array<{
    role: string;
    title: string;
    name: string;
  }>;
}

export interface DataQualityReport {
  totalAssets: number;
  healthScore: number;
  missingSerialNumberCount: number;
  missingBarcodeCount: number;
  missingBrandModelCount: number;
  missingRoomCount: number;
  unassignedActiveAssetsCount: number;
  zeroCostAssetsCount: number;
  issues: Array<{
    assetId: number;
    assetCode: string;
    assetName: string;
    departmentName: string;
    categoryName: string;
    missingFields: string[];
    riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  }>;
}

