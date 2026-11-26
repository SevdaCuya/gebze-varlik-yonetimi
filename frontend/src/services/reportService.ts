import { apiRequest } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import {
  DepreciationReportItem,
  Form13ReportItem,
  DisposalReportItem,
} from '../types/report';
import { MaintenanceCostSummary } from '../types/maintenance';

export interface CustomReportFilter {
  columns?: string[];
  departmentId?: number;
  categoryId?: number;
  status?: string;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface CustomReportResult {
  totalCount: number;
  totalCost: number;
  totalNetBookValue: number;
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface SavedReportView {
  id: number;
  viewName: string;
  description?: string;
  selectedColumns: string;
  filterCriteria?: string;
  createdBy: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export const reportService = {
  getDepreciationReport: (): Promise<DepreciationReportItem[]> => {
    return apiRequest<DepreciationReportItem[]>(API_ENDPOINTS.REPORTS_DEPRECIATION);
  },

  getForm13Report: (departmentId?: number): Promise<Form13ReportItem[]> => {
    const q = departmentId ? `?departmentId=${departmentId}` : '';
    return apiRequest<Form13ReportItem[]>(`${API_ENDPOINTS.REPORTS_FORM13}${q}`);
  },

  getDisposalReport: (): Promise<DisposalReportItem[]> => {
    return apiRequest<DisposalReportItem[]>(API_ENDPOINTS.REPORTS_DISPOSAL);
  },

  getMaintenanceCostReport: (departmentId?: number): Promise<MaintenanceCostSummary[]> => {
    const q = departmentId ? `?departmentId=${departmentId}` : '';
    return apiRequest<MaintenanceCostSummary[]>(`/api/reports/maintenance-cost${q}`);
  },

  generateCustomReport: (req: CustomReportFilter): Promise<CustomReportResult> => {
    return apiRequest<CustomReportResult>('/api/reports/custom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
  },

  getSavedViews: (): Promise<SavedReportView[]> => {
    return apiRequest<SavedReportView[]>('/api/reports/saved-views');
  },

  createSavedView: (data: {
    viewName: string;
    description?: string;
    selectedColumns: string;
    filterCriteria?: string;
  }): Promise<SavedReportView> => {
    return apiRequest<SavedReportView>('/api/reports/saved-views', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deleteSavedView: (id: number): Promise<void> => {
    return apiRequest<void>(`/api/reports/saved-views/${id}`, {
      method: 'DELETE',
    });
  },

  getExportUrl: (type: 'form13' | 'depreciation' | 'disposal' | 'maintenance_cost', departmentId?: number): string => {
    const params = new URLSearchParams();
    params.set('type', type);
    if (departmentId) params.set('departmentId', String(departmentId));
    return `${API_ENDPOINTS.REPORTS_EXPORT}?${params.toString()}`;
  },
};
