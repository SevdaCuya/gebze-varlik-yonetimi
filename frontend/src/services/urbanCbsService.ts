import { apiRequest } from '../api/client';

export interface UrbanAsset {
  id: number;
  assetCode: string;
  name: string;
  infraCategory: string;
  neighborhood: string;
  streetOrPark: string;
  latitude: number;
  longitude: number;
  departmentName: string;
  conditionStatus: string;
  specsSummary?: string;
  lastInspectedAt?: string;
  notes?: string;
}

export interface CitizenRequestItem {
  id: number;
  ticketNo: string;
  sourceChannel: string;
  citizenMaskedName: string;
  neighborhood: string;
  infraAssetId?: number | null;
  infraCode?: string | null;
  infraName?: string | null;
  issueSummary: string;
  priority: string;
  status: string;
  linkedMaintenanceOrderNo?: string | null;
  createdAt: string;
}

export interface FleetOperationLog {
  id: number;
  vehicleId?: number | null;
  plateNumber: string;
  logType: string;
  driverName: string;
  kmReading: number;
  fuelLiters: number;
  costAmount: number;
  routeOrMission?: string;
  tireLifePercent: number;
  gpsLat?: number;
  gpsLng?: number;
  notes?: string;
  logDate: string;
}

export interface SlaContractItem {
  id: number;
  contractNo: string;
  vendorName: string;
  scopeCategory: string;
  slaResponseHours: number;
  slaResolutionHours: number;
  avgDowntimeHours: number;
  avgResponseHours?: number;
  complianceRate: number;
  workOrderCount?: number;
  completedWorkOrders?: number;
  calculatedFromWorkOrders?: boolean;
  annualCost: number;
  validUntil: string;
  status: string;
}

export interface PmScheduleItem {
  id: number;
  scheduleCode: string;
  name: string;
  category: string;
  triggerType: string;
  frequency: string;
  intervalDays: number;
  intervalMeter?: number;
  department: string;
  vendor: string;
  lastDone: string;
  nextDue: string;
  daysRemaining: number;
  priority: 'KRITIK' | 'NORMAL' | 'PLANLI' | string;
  standard: string;
  checklistItems?: string;
}

export const urbanCbsService = {
  getUrbanAssets: (): Promise<UrbanAsset[]> => apiRequest('/api/urban/assets'),

  createUrbanAsset: (payload: Partial<UrbanAsset>): Promise<{ success: boolean; id: number; assetCode: string }> =>
    apiRequest('/api/urban/assets', { method: 'POST', body: JSON.stringify(payload) }),

  getCitizenRequests: (): Promise<CitizenRequestItem[]> => apiRequest('/api/urban/citizen-requests'),

  createCitizenRequest: (payload: {
    sourceChannel: string;
    citizenName: string;
    neighborhood: string;
    infraAssetId?: number;
    issueSummary: string;
    priority: string;
  }): Promise<{ success: boolean; ticketNo: string }> =>
    apiRequest('/api/urban/citizen-requests', { method: 'POST', body: JSON.stringify(payload) }),

  convertTicketToWorkOrder: (id: number): Promise<{ success: boolean; workOrderNo: string; ticketNo: string }> =>
    apiRequest(`/api/urban/citizen-requests/${id}/convert-work-order`, { method: 'POST' }),

  getFleetOperations: (): Promise<FleetOperationLog[]> => apiRequest('/api/fleet/operations'),

  createFleetOperation: (payload: Partial<FleetOperationLog>): Promise<{ success: boolean }> =>
    apiRequest('/api/fleet/operations', { method: 'POST', body: JSON.stringify(payload) }),

  getSlaContracts: (): Promise<SlaContractItem[]> => apiRequest('/api/maintenances/sla-contracts'),

  getPmSchedules: (): Promise<PmScheduleItem[]> => apiRequest('/api/maintenances/pm-schedules'),

  checkNationalIntegrations: (): Promise<{
    checkedService: string;
    timestamp: string;
    integrations: Array<{ code: string; name: string; status: string; mode?: string; note?: string; latencyMs: number }>;
  }> => apiRequest('/api/system/integration-check', { method: 'POST', body: JSON.stringify({ service: 'ALL' }) }),
};
