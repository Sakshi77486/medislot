import { apiRequest, IS_DEMO_MODE } from './client';

export interface FollowUp {
  id: string;
  clinicId: string;
  appointmentId: string;
  status: 'RECOMMENDED' | 'REQUESTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
  recommendedFrom?: string;
  recommendedTo?: string;
  instructions?: string;
}

export const followUpsApi = {
  async list(clinicId?: string): Promise<FollowUp[]> {
    if (IS_DEMO_MODE) return [];
    const params = clinicId ? `?clinicId=${encodeURIComponent(clinicId)}` : '';
    return apiRequest<FollowUp[]>(`/follow-ups${params}`);
  },
  async recommend(input: {
    appointmentId: string;
    recommendedFrom?: string;
    recommendedTo?: string;
    instructions?: string;
  }): Promise<FollowUp> {
    return apiRequest<FollowUp>('/follow-ups', { method: 'POST', body: input });
  },
  async request(followUpId: string, expiresAt?: string): Promise<FollowUp> {
    return apiRequest<FollowUp>(`/follow-ups/${followUpId}/request`, {
      method: 'PATCH',
      body: { expiresAt },
    });
  },
};
