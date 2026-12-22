import { apiRequest, IS_DEMO_MODE } from './client';

export interface SupportTicket {
  id: string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_USER' | 'RESOLVED' | 'CLOSED';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  createdAt: string;
}

export const supportApi = {
  async list(): Promise<SupportTicket[]> {
    if (IS_DEMO_MODE) return [];
    return apiRequest<SupportTicket[]>('/support/tickets');
  },
  async create(input: {
    subject: string;
    description: string;
    clinicId?: string;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  }): Promise<SupportTicket> {
    return apiRequest<SupportTicket>('/support/tickets', { method: 'POST', body: input });
  },
};
