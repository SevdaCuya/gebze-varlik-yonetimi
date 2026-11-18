import { apiRequest } from '../api/client';

export interface WebhookSubscription {
  id: number;
  targetUrl: string;
  secretKey: string;
  subscribedEvents: string;
  description?: string;
  isActive: boolean;
  failureCount: number;
  lastDeliveryAt?: string;
  lastStatusCode?: number;
  createdBy: string;
  createdAt: string;
}

export interface WebhookDeliveryLog {
  id: number;
  subscriptionId: number;
  eventType: string;
  payload: string;
  responseStatus?: number;
  responseBody?: string;
  isSuccess: boolean;
  durationMs?: number;
  attemptTime: string;
}

export interface WebhookTestResult {
  success: boolean;
  statusCode?: number;
  message?: string;
  durationMs?: number;
}

export const webhookService = {
  getSubscriptions: (): Promise<WebhookSubscription[]> => {
    return apiRequest<WebhookSubscription[]>('/api/webhooks');
  },

  getSubscription: (id: number): Promise<WebhookSubscription> => {
    return apiRequest<WebhookSubscription>(`/api/webhooks/${id}`);
  },

  createSubscription: (data: {
    targetUrl: string;
    secretKey?: string;
    subscribedEvents: string;
    description?: string;
  }): Promise<WebhookSubscription> => {
    return apiRequest<WebhookSubscription>('/api/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateSubscription: (
    id: number,
    data: {
      targetUrl?: string;
      subscribedEvents?: string;
      description?: string;
      isActive?: boolean;
    }
  ): Promise<WebhookSubscription> => {
    return apiRequest<WebhookSubscription>(`/api/webhooks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deleteSubscription: (id: number): Promise<void> => {
    return apiRequest<void>(`/api/webhooks/${id}`, {
      method: 'DELETE',
    });
  },

  getDeliveryLogs: (id: number, limit = 50): Promise<WebhookDeliveryLog[]> => {
    return apiRequest<WebhookDeliveryLog[]>(`/api/webhooks/${id}/logs?limit=${limit}`);
  },

  testPing: (id: number): Promise<WebhookTestResult> => {
    return apiRequest<WebhookTestResult>(`/api/webhooks/${id}/test`, {
      method: 'POST',
    });
  },
};
