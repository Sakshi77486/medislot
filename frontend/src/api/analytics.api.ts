import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';

export interface ClinicAnalyticsSummary {
  isDemoData: boolean;
  appointmentTrend: { date: string; scheduled: number; completed: number; cancelled: number }[];
  revenueTrend: { month: string; amountInr: number }[];
  doctorPerformance: { doctorName: string; consultations: number; revenueInr: number }[];
  statusDistribution: { name: string; value: number }[];
}

export interface PlatformAnalyticsSummary {
  isDemoData: boolean;
  monthlyRevenue: { month: string; mrrInr: number; collectedInr: number }[];
  clinicGrowth: { month: string; clinics: number }[];
  appointmentVolume: { month: string; appointments: number }[];
  subscriptionMix: { plan: string; count: number }[];
}

export const analyticsApi = {
  async getClinicAnalytics(clinicId: string): Promise<ClinicAnalyticsSummary> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const apts = demoStore.appointments.filter((a) => a.clinicId === clinicId);
        const docs = demoStore.doctors.filter((d) =>
          d.affiliations.some((a) => a.clinicId === clinicId)
        );
        const statusCounts: Record<string, number> = {};
        for (const a of apts) {
          statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
        }
        return {
          isDemoData: true,
          appointmentTrend: [
            { date: 'Mon', scheduled: 14, completed: 12, cancelled: 1 },
            { date: 'Tue', scheduled: 18, completed: 16, cancelled: 1 },
            { date: 'Wed', scheduled: 16, completed: 15, cancelled: 0 },
            { date: 'Thu', scheduled: 21, completed: 18, cancelled: 2 },
            { date: 'Fri', scheduled: 19, completed: 17, cancelled: 1 },
            { date: 'Sat', scheduled: 12, completed: 11, cancelled: 0 },
          ],
          revenueTrend: [
            { month: 'Jul', amountInr: 142000 },
            { month: 'Aug', amountInr: 158500 },
            { month: 'Sep', amountInr: 164000 },
            { month: 'Oct', amountInr: 181200 },
            { month: 'Nov', amountInr: 194000 },
            { month: 'Dec', amountInr: 208400 },
          ],
          doctorPerformance: docs.map((d) => ({
            doctorName: d.fullName.replace('Dr. ', ''),
            consultations: apts.filter((a) => a.doctorId === d.id).length + 12,
            revenueInr:
              (apts.filter((a) => a.doctorId === d.id).length + 12) *
              (d.affiliations.find((af) => af.clinicId === clinicId)?.consultationFee || 700),
          })),
          statusDistribution: Object.entries(statusCounts).map(([name, value]) => ({
            name: name.replace('_', ' '),
            value,
          })),
        };
      });
    }
    return apiRequest<ClinicAnalyticsSummary>(`/clinics/${clinicId}/analytics`);
  },

  async getPlatformAnalytics(): Promise<PlatformAnalyticsSummary> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const planCounts: Record<string, number> = {};
        for (const sub of demoStore.subscriptions) {
          planCounts[sub.planName] = (planCounts[sub.planName] || 0) + 1;
        }
        return {
          isDemoData: true,
          monthlyRevenue: [
            { month: 'Jul', mrrInr: 24500, collectedInr: 24500 },
            { month: 'Aug', mrrInr: 31000, collectedInr: 31000 },
            { month: 'Sep', mrrInr: 38500, collectedInr: 37000 },
            { month: 'Oct', mrrInr: 44000, collectedInr: 44000 },
            { month: 'Nov', mrrInr: 50400, collectedInr: 48900 },
            { month: 'Dec', mrrInr: 54987, collectedInr: 53488 },
          ],
          clinicGrowth: [
            { month: 'Jul', clinics: 1 },
            { month: 'Aug', clinics: 2 },
            { month: 'Sep', clinics: 2 },
            { month: 'Oct', clinics: 3 },
            { month: 'Nov', clinics: 4 },
            { month: 'Dec', clinics: 4 },
          ],
          appointmentVolume: [
            { month: 'Jul', appointments: 120 },
            { month: 'Aug', appointments: 185 },
            { month: 'Sep', appointments: 240 },
            { month: 'Oct', appointments: 310 },
            { month: 'Nov', appointments: 390 },
            { month: 'Dec', appointments: 445 },
          ],
          subscriptionMix: Object.entries(planCounts).map(([plan, count]) => ({ plan, count })),
        };
      });
    }
    return apiRequest<PlatformAnalyticsSummary>('/super-admin/analytics');
  },
};
