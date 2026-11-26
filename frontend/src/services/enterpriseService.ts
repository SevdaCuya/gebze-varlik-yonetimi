import { apiRequest } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { PageResponse, CursorResponse, PageParams } from '../types/api';
import { FleetVehicle, FleetStatusUpdateRequest } from '../types/fleet';
import { ProcurementOrder } from '../types/procurement';
import {
  InventoryAudit,
  AuditScan,
  AuditScanResult,
  AuditReconciliationSummary,
  SystemAuditLog,
  AuditFullReport,
  DataQualityReport,
} from '../types/audit';
import { SystemSetting } from '../types/settings';

export const enterpriseService = {
  // Fleet
  getFleet: (params?: PageParams & {
    departmentId?: number;
    vehicleType?: string;
    status?: string;
  }): Promise<PageResponse<FleetVehicle>> => {
    const searchParams = new URLSearchParams();
    if (params?.page !== undefined) searchParams.set('page', String(params.page));
    if (params?.size !== undefined) searchParams.set('size', String(params.size));
    if (params?.sort) searchParams.set('sort', params.sort);
    if (params?.q) searchParams.set('q', params.q);
    if (params?.departmentId) searchParams.set('departmentId', String(params.departmentId));
    if (params?.vehicleType) searchParams.set('vehicleType', params.vehicleType);
    if (params?.status) searchParams.set('status', params.status);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<PageResponse<FleetVehicle>>(`${API_ENDPOINTS.FLEET}${query}`);
  },

  updateFleetStatus: (id: number, payload: FleetStatusUpdateRequest): Promise<{ status: string; message: string }> => {
    return apiRequest<{ status: string; message: string }>(`${API_ENDPOINTS.FLEET}/${id}/status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Procurement & Accounting (MYS / 5018)
  getProcurement: (params?: PageParams & {
    departmentId?: number;
    status?: string;
  }): Promise<PageResponse<ProcurementOrder>> => {
    const searchParams = new URLSearchParams();
    if (params?.page !== undefined) searchParams.set('page', String(params.page));
    if (params?.size !== undefined) searchParams.set('size', String(params.size));
    if (params?.sort) searchParams.set('sort', params.sort);
    if (params?.q) searchParams.set('q', params.q);
    if (params?.departmentId) searchParams.set('departmentId', String(params.departmentId));
    if (params?.status) searchParams.set('status', params.status);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<PageResponse<ProcurementOrder>>(`${API_ENDPOINTS.PROCUREMENT}${query}`);
  },

  createProcurementOrder: (payload: {
    title: string;
    departmentId?: number;
    procurementType?: string;
    supplierName?: string;
    estimatedBudget?: number;
    description?: string;
  }): Promise<{ success: boolean; id: number; orderNo: string }> => {
    return apiRequest<{ success: boolean; id: number; orderNo: string }>(API_ENDPOINTS.PROCUREMENT, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  receiveProcurementOrder: (
    id: number,
    payload: {
      finalAmount?: number;
      tifAccountCode?: string;
      invoiceNo?: string;
      notes?: string;
    }
  ): Promise<{ success: boolean; voucherNo: string; invoiceNo: string; tifAccountCode: string; amount: number }> => {
    return apiRequest<{ success: boolean; voucherNo: string; invoiceNo: string; tifAccountCode: string; amount: number }>(
      `${API_ENDPOINTS.PROCUREMENT}/${id}/receive`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  getAccountingSummary: (): Promise<{
    balances: Array<{
      accountCode: string;
      accountTitle: string;
      assetCount: number;
      totalBookValue: number;
      accountingLedgerBalance?: number;
      difference?: number;
      reconciled?: boolean;
    }>;
    vouchers: Array<{
      id: number;
      voucherNo: string;
      procurementOrderId?: number;
      tifAccountCode: string;
      debitAccount: string;
      creditAccount: string;
      amount: number;
      departmentName: string;
      supplierName: string;
      invoiceNo?: string;
      mysSyncStatus: string;
      description?: string;
      createdBy: string;
      createdAt: string;
      voucherStage?: string;
      vatAmount?: number;
      stampTaxAmount?: number;
      budgetAccountCode?: string;
    }>;
    totalAssetsBookValue: number;
    totalAccountingLedger?: number;
    reconciliationDiff?: number;
    totalVouchersAmount: number;
  }> => {
    return apiRequest(`${API_ENDPOINTS.PROCUREMENT}/accounting-summary`);
  },

  // Audits & Physical Counting
  getAudits: (): Promise<InventoryAudit[]> => {
    return apiRequest<InventoryAudit[]>(API_ENDPOINTS.AUDITS);
  },

  createAudit: (payload: {
    title: string;
    scopeDescription?: string;
    departmentId?: number;
    roomId?: number;
  }): Promise<InventoryAudit> => {
    return apiRequest<InventoryAudit>(API_ENDPOINTS.AUDITS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  completeAudit: (auditId: number): Promise<{ status: string; message: string }> => {
    return apiRequest<{ status: string; message: string }>(`${API_ENDPOINTS.AUDITS}/${auditId}/complete`, {
      method: 'POST',
    });
  },

  getAuditReport: (auditId: number): Promise<AuditFullReport> => {
    return apiRequest<AuditFullReport>(`${API_ENDPOINTS.AUDITS}/${auditId}/report`);
  },

  getAuditScans: (auditId: number): Promise<AuditScan[]> => {
    return apiRequest<AuditScan[]>(`${API_ENDPOINTS.AUDITS}/${auditId}/scans`);
  },

  getAuditReconciliation: (auditId: number): Promise<AuditReconciliationSummary> => {
    return apiRequest<AuditReconciliationSummary>(`${API_ENDPOINTS.AUDITS}/${auditId}/reconciliation`);
  },

  recordAuditScan: (
    auditId: number,
    payload: { assetCode: string; scannedLocation: string; scanSource?: string }
  ): Promise<AuditScanResult> => {
    return apiRequest<AuditScanResult>(`${API_ENDPOINTS.AUDITS}/${auditId}/scan`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getDataQualityReport: (): Promise<DataQualityReport> => {
    return apiRequest<DataQualityReport>(API_ENDPOINTS.REPORTS_DATA_QUALITY);
  },

  // System Audit Logs (Keyset)
  getAuditLogs: (params?: {
    cursor?: string;
    size?: number;
    actionType?: string;
    actor?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<CursorResponse<SystemAuditLog>> => {
    const searchParams = new URLSearchParams();
    if (params?.cursor) searchParams.set('cursor', params.cursor);
    if (params?.size) searchParams.set('size', String(params.size));
    if (params?.actionType) searchParams.set('actionType', params.actionType);
    if (params?.actor) searchParams.set('actor', params.actor);
    if (params?.dateFrom) searchParams.set('dateFrom', params.dateFrom);
    if (params?.dateTo) searchParams.set('dateTo', params.dateTo);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<CursorResponse<SystemAuditLog>>(`${API_ENDPOINTS.AUDIT_LOGS}${query}`);
  },

  // System Settings
  getSettings: (): Promise<SystemSetting[]> => {
    return apiRequest<SystemSetting[]>(API_ENDPOINTS.SETTINGS);
  },

  updateSetting: (paramKey: string, paramValue: string): Promise<{ status: string; message: string }> => {
    return apiRequest<{ status: string; message: string }>(API_ENDPOINTS.SETTINGS, {
      method: 'POST',
      body: JSON.stringify({ paramKey, paramValue }),
    });
  },
};

