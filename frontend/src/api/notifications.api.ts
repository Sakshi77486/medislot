import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { AuditLog, NotificationItem, UserRole } from '@/src/types';

export const notificationsApi = {
  async getPreferences() {
    if (IS_DEMO_MODE) return null;
    return apiRequest('/notifications/preferences');
  },
  async updatePreferences(patch: Record<string, boolean>) {
    if (IS_DEMO_MODE) return patch;
    return apiRequest('/notifications/preferences', { method: 'PATCH', body: patch });
  },
  async list(role: UserRole, clinicId?: string): Promise<NotificationItem[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.notifications.filter(
          (n) =>
            (n.recipientRole === role || n.recipientRole === 'ALL') &&
            (!n.clinicId || !clinicId || n.clinicId === clinicId)
        )
      );
    }
    return apiRequest<NotificationItem[]>('/notifications');
  },

  async markRead(notificationId: string): Promise<void> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const n = demoStore.notifications.find((item) => item.id === notificationId);
        if (n) n.isRead = true;
      });
    }
    await apiRequest(`/notifications/${notificationId}/read`, { method: 'PATCH' });
  },

  async listAuditLogs(): Promise<AuditLog[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.auditLogs);
    }
    return apiRequest<AuditLog[]>('/super-admin/audit-logs');
  },
};
