import { apiRequest } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import {
  ApprovalRequest,
  CreateApprovalRequest,
  ApprovalDecisionRequest,
  ApprovalDisposalReportResponse,
} from '../types/approval';

export const approvalService = {
  getRequests: (params?: {
    status?: string;
    departmentId?: number;
    targetType?: string;
  }): Promise<ApprovalRequest[]> => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.departmentId) searchParams.set('department_id', String(params.departmentId));
    if (params?.targetType) searchParams.set('target_type', params.targetType);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<ApprovalRequest[]>(`${API_ENDPOINTS.APPROVALS}${query}`);
  },

  getRequest: (id: number): Promise<ApprovalRequest> => {
    return apiRequest<ApprovalRequest>(`${API_ENDPOINTS.APPROVALS}/${id}`);
  },

  getDisposalReport: (id: number): Promise<ApprovalDisposalReportResponse> => {
    return apiRequest<ApprovalDisposalReportResponse>(`${API_ENDPOINTS.APPROVALS}/${id}/disposal-report`);
  },

  createRequest: (payload: CreateApprovalRequest): Promise<ApprovalRequest> => {
    return apiRequest<ApprovalRequest>(API_ENDPOINTS.APPROVALS, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  decideRequest: (id: number, payload: ApprovalDecisionRequest): Promise<ApprovalRequest> => {
    return apiRequest<ApprovalRequest>(`${API_ENDPOINTS.APPROVALS}/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getCommissionSignatures: (id: number): Promise<Array<{
    id: number;
    approvalRequestId: number;
    stepOrder: number;
    memberRole: string;
    signerUserId?: number | null;
    signerName: string;
    signerTitle: string;
    decision: string;
    signedAt?: string | null;
    signatureHash?: string | null;
    notes?: string | null;
  }>> => apiRequest(`${API_ENDPOINTS.APPROVALS}/${id}/commission`),

  signCommissionStep: (
    id: number,
    payload: { stepOrder: number; approve: boolean; notes?: string }
  ): Promise<Array<Record<string, unknown>>> =>
    apiRequest(`${API_ENDPOINTS.APPROVALS}/${id}/commission/sign`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
