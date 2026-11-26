import { apiRequest } from '../api/client';

export interface TasinirRequisition {
  id: number;
  requestNo: string;
  requestType: string;
  tifCode?: string;
  itemName: string;
  quantity: number;
  unit: string;
  sourceDepartmentId?: number;
  sourceDepartmentName?: string;
  targetDepartmentId?: number;
  targetDepartmentName: string;
  requestedBy: string;
  approvedBy?: string;
  status: string;
  justification?: string;
  decisionNote?: string;
  createdAt: string;
  decidedAt?: string;
}

export const omisService = {
  getRequisitions: (params?: { status?: string; requestType?: string }): Promise<TasinirRequisition[]> => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.requestType) sp.set('requestType', params.requestType);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest<TasinirRequisition[]>(`/api/omis/requisitions${qs}`);
  },

  createRequisition: (payload: {
    requestType: string;
    tifCode?: string;
    itemName: string;
    quantity: number;
    unit: string;
    sourceDepartmentId?: number;
    sourceDepartmentName?: string;
    targetDepartmentId?: number;
    justification?: string;
  }): Promise<{ success: boolean; id: number; requestNo: string }> => {
    return apiRequest('/api/omis/requisitions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  decideRequisition: (
    id: number,
    payload: { status: 'ONAYLANDI' | 'KARSILANDI' | 'REDDEDILDI'; decisionNote?: string }
  ): Promise<{ success: boolean; id: number; status: string }> => {
    return apiRequest(`/api/omis/requisitions/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getOrnek1: (q?: string): Promise<Array<Record<string, unknown>>> => {
    const qs = q ? `?q=${encodeURIComponent(q)}` : '';
    return apiRequest(`/api/omis/ledgers/ornek1${qs}`);
  },

  getOrnek2: (accountCode?: string, q?: string): Promise<Array<Record<string, unknown>>> => {
    const sp = new URLSearchParams();
    if (accountCode) sp.set('accountCode', accountCode);
    if (q) sp.set('q', q);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest(`/api/omis/ledgers/ornek2${qs}`);
  },

  getOrnek8RoomList: (roomId: number): Promise<{
    room: Record<string, string | number>;
    items: Array<Record<string, string | number>>;
    totalCount: number;
  }> => {
    return apiRequest(`/api/omis/ledgers/ornek8?roomId=${roomId}`);
  },

  getOrnek14: (departmentId?: number): Promise<{
    departmentName: string;
    fiscalYear: number;
    rows: Array<{
      accountCode: string;
      accountName: string;
      totalQty: number;
      activeQty: number;
      disposedQty: number;
      totalAmount: number;
      endingAmount: number;
      disposedAmount: number;
    }>;
  }> => {
    const qs = departmentId ? `?departmentId=${departmentId}` : '';
    return apiRequest(`/api/omis/ledgers/ornek14${qs}`);
  },

  getReconciliation: (): Promise<{
    fiscalYear: number;
    totalInventoryBalance: number;
    totalAccountingBalance: number;
    totalDifference: number;
    rows: Array<{
      accountCode: string;
      accountName: string;
      assetCount: number;
      inventoryBalance: number;
      accountingBalance: number;
      difference: number;
      reconciled: boolean;
      accumulatedDepreciation: number;
      postedDepreciationLedger: number;
      netBookValue: number;
      voucherCount: number;
    }>;
    depreciationEntries: Array<{
      id: number;
      fiscalYear: number;
      periodCode: string;
      accountCode: string;
      debitAccount: string;
      creditAccount: string;
      assetCount: number;
      grossCostTotal: number;
      periodDepreciation: number;
      accumulatedDepreciation: number;
      netBookValue: number;
      voucherNo: string;
      createdBy: string;
      createdAt: string;
    }>;
  }> => apiRequest('/api/omis/reconciliation'),

  getExtraForms: (): Promise<{
    ornek9MuayeneKabul: Array<Record<string, unknown>>;
    ornek10KayittanDusme: Array<Record<string, unknown>>;
    ornek11DevirTeslim: Array<Record<string, unknown>>;
  }> => apiRequest('/api/omis/forms/extra'),
};
