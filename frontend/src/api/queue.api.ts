import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { QueueEntry, QueueStatus } from '@/src/types';

export const queueApi = {
  async list(clinicId: string, doctorId?: string): Promise<QueueEntry[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.queue
          .filter((q) => q.clinicId === clinicId && (!doctorId || q.doctorId === doctorId))
          .sort((a, b) => a.queueNumber - b.queueNumber)
      );
    }
    return apiRequest<QueueEntry[]>(`/clinics/${clinicId}/queue`);
  },

  async addWalkIn(input: {
    clinicId: string;
    doctorId: string;
    patientId: string;
    notes?: string;
  }): Promise<QueueEntry> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.addToQueue({
          clinicId: input.clinicId,
          doctorId: input.doctorId,
          patientId: input.patientId,
          isWalkIn: true,
          notes: input.notes,
        })
      );
    }
    return apiRequest<QueueEntry>(`/clinics/${input.clinicId}/queue`, {
      method: 'POST',
      body: input,
    });
  },

  async updateStatus(queueId: string, status: QueueStatus): Promise<QueueEntry> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.updateQueueStatus(queueId, status));
    }
    return apiRequest<QueueEntry>(`/queue/${queueId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },
};
