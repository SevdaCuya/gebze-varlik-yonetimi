import { apiRequest } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { PageResponse, PageParams } from '../types/api';
import { RealEstate, RealEstateRequest } from '../types/realEstate';

export const realEstateService = {
  getAll: (params?: PageParams & {
    propertyType?: string;
    departmentId?: number;
    isLeased?: number;
  }): Promise<PageResponse<RealEstate>> => {
    const searchParams = new URLSearchParams();
    if (params?.page !== undefined) searchParams.set('page', String(params.page));
    if (params?.size !== undefined) searchParams.set('size', String(params.size));
    if (params?.sort) searchParams.set('sort', params.sort);
    if (params?.q) searchParams.set('q', params.q);
    if (params?.propertyType && params.propertyType !== 'Tümü') {
      searchParams.set('propertyType', params.propertyType);
    }
    if (params?.departmentId) searchParams.set('departmentId', String(params.departmentId));
    if (params?.isLeased !== undefined) searchParams.set('isLeased', String(params.isLeased));
    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<PageResponse<RealEstate>>(`${API_ENDPOINTS.REAL_ESTATES}${query}`);
  },

  getById: (id: number): Promise<RealEstate> => {
    return apiRequest<RealEstate>(`${API_ENDPOINTS.REAL_ESTATES}/${id}`);
  },

  create: (request: RealEstateRequest): Promise<RealEstate> => {
    return apiRequest<RealEstate>(API_ENDPOINTS.REAL_ESTATES, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  update: (id: number, request: RealEstateRequest): Promise<RealEstate> => {
    return apiRequest<RealEstate>(`${API_ENDPOINTS.REAL_ESTATES}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  },

  delete: (id: number): Promise<void> => {
    return apiRequest<void>(`${API_ENDPOINTS.REAL_ESTATES}/${id}`, {
      method: 'DELETE',
    });
  },

  getRentSchedules: (realEstateId?: number): Promise<RentScheduleItem[]> => {
    const q = realEstateId ? `?realEstateId=${realEstateId}` : '';
    return apiRequest<RentScheduleItem[]>(`${API_ENDPOINTS.REAL_ESTATES}/rent-schedules${q}`);
  },

  collectRentSchedule: (
    scheduleId: number,
    payload?: { amount?: number; receiptNo?: string }
  ): Promise<{ success: boolean; scheduleId: number }> => {
    return apiRequest<{ success: boolean; scheduleId: number }>(
      `${API_ENDPOINTS.REAL_ESTATES}/rent-schedules/${scheduleId}/collect`,
      {
        method: 'POST',
        body: JSON.stringify(payload ?? {}),
      }
    );
  },
};

export interface RentScheduleItem {
  id: number;
  realEstateId: number;
  realEstateCode: string;
  realEstateName: string;
  tenantName?: string;
  leaseContractNo?: string;
  periodLabel: string;
  dueDate: string;
  accruedAmount: number;
  collectedAmount: number;
  lateFeeAmount: number;
  status: string;
  receiptNo?: string;
  collectedAt?: string;
  sourceSystem?: string;
}
