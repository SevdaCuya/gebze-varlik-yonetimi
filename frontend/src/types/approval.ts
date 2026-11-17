export interface ApprovalRequest {
  id: number;
  requestNumber: string;
  requestType: 'HURDAYA_AYIRMA' | 'DEVIR_CIKIS' | 'SATIS' | 'BAGIS' | 'ZAYIAT_CALINMA' | 'TERKIN' | 'TRANSFER';
  requestTypeLabel: string;
  targetType: 'ASSET' | 'STOCK';
  targetId: number;
  targetCode?: string;
  targetName?: string;
  departmentId?: number;
  departmentName?: string;
  justification: string;
  detailsJson?: string;
  requesterId: number;
  requesterName: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  statusLabel: string;
  approverId?: number;
  approverName?: string;
  decidedAt?: string;
  rejectionReason?: string;
  notes?: string;
}

export interface CreateApprovalRequest {
  requestType: string;
  targetType: 'ASSET' | 'STOCK';
  targetId: number;
  justification: string;
  detailsJson?: string;
  notes?: string;
}

export interface ApprovalDecisionRequest {
  approve: boolean;
  reason?: string;
  notes?: string;
}

export interface ApprovalDisposalReportResponse {
  approvalId: number;
  reportNumber: string;
  requestType: string;
  requestTypeLabel: string;
  requestedAt: string;
  requesterName: string;
  departmentName: string;
  approverName?: string;
  decidedAt?: string;
  status: string;
  statusLabel: string;
  assetId: number;
  assetCode: string;
  assetName: string;
  barcode: string;
  serialNumber: string;
  brand: string;
  model: string;
  categoryName: string;
  accountCode: string;
  cost: number;
  accumulatedDepreciation: number;
  netBookValue: number;
  justification: string;
  legalBasis: string;
  disclaimer: string;
}
