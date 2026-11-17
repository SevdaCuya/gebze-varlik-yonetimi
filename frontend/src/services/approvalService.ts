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
};
