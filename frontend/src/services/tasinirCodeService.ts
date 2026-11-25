import { apiRequest } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { PageResponse } from '../types/api';
import { TasinirCode, TasinirCodeSummary } from '../types/tasinirCode';

export interface TasinirCodeQueryParams {
  q?: string;
  accountCode?: string;
  parentCode?: string;
  level?: number;
  leafOnly?: boolean;
  page?: number;
  size?: number;
}

export const tasinirCodeService = {
  search: (params?: TasinirCodeQueryParams): Promise<PageResponse<TasinirCode>> => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.accountCode) sp.set('accountCode', params.accountCode);
    if (params?.parentCode) sp.set('parentCode', params.parentCode);
    if (params?.level !== undefined) sp.set('level', String(params.level));
    if (params?.leafOnly) sp.set('leafOnly', 'true');
    if (params?.page !== undefined) sp.set('page', String(params.page));
    if (params?.size !== undefined) sp.set('size', String(params.size));
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest<PageResponse<TasinirCode>>(`${API_ENDPOINTS.TASINIR_CODES}${qs}`);
  },

  getSummary: (): Promise<TasinirCodeSummary> => {
    return apiRequest<TasinirCodeSummary>(`${API_ENDPOINTS.TASINIR_CODES}/summary`);
  },

  getChildren: (parentCode?: string): Promise<TasinirCode[]> => {
    const qs = parentCode ? `?parentCode=${encodeURIComponent(parentCode)}` : '';
    return apiRequest<TasinirCode[]>(`${API_ENDPOINTS.TASINIR_CODES}/children${qs}`);
  },

  getByCode: (code: string): Promise<TasinirCode> => {
    return apiRequest<TasinirCode>(`${API_ENDPOINTS.TASINIR_CODES}/${encodeURIComponent(code)}`);
  },
};
