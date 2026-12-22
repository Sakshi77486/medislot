import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { ClinicSubscription, PlatformSettings, SubscriptionPlan } from '@/src/types';

export const subscriptionsApi = {
  async listPlans(): Promise<SubscriptionPlan[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.plans);
    }
    return apiRequest<SubscriptionPlan[]>('/plans');
  },

  async savePlan(plan: Omit<SubscriptionPlan, 'id'> & { id?: string }): Promise<SubscriptionPlan> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        if (plan.id) {
          const idx = demoStore.plans.findIndex((p) => p.id === plan.id);
          if (idx !== -1) {
            demoStore.plans[idx] = { ...demoStore.plans[idx], ...plan } as SubscriptionPlan;
            return demoStore.plans[idx];
          }
        }
        const created: SubscriptionPlan = { ...plan, id: `pln_${Date.now()}` };
        demoStore.plans.push(created);
        return created;
      });
    }
    return apiRequest<SubscriptionPlan>('/super-admin/plans', { method: 'POST', body: plan });
  },

  async togglePlanActive(planId: string): Promise<SubscriptionPlan> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const p = demoStore.plans.find((item) => item.id === planId);
        if (!p) throw new Error('Plan not found.');
        p.isActive = !p.isActive;
        return p;
      });
    }
    return apiRequest<SubscriptionPlan>(`/super-admin/plans/${planId}/toggle`, { method: 'PATCH' });
  },

  async listClinicSubscriptions(clinicId?: string): Promise<ClinicSubscription[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.subscriptions.filter((s) => !clinicId || s.clinicId === clinicId)
      );
    }
    return apiRequest<ClinicSubscription[]>('/subscriptions');
  },

  async getPlatformSettings(): Promise<PlatformSettings> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.platformSettings);
    }
    return apiRequest<PlatformSettings>('/super-admin/settings');
  },

  async updatePlatformSettings(patch: Partial<PlatformSettings>): Promise<PlatformSettings> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        demoStore.platformSettings = { ...demoStore.platformSettings, ...patch };
        return demoStore.platformSettings;
      });
    }
    return apiRequest<PlatformSettings>('/super-admin/settings', { method: 'PATCH', body: patch });
  },
};
