import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { MedicalRecord } from '@/src/types';

export const medicalRecordsApi = {
  async list(filters: { clinicId?: string; doctorId?: string; patientId?: string }): Promise<MedicalRecord[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.medicalRecords.filter((r) => {
          if (filters.clinicId && r.clinicId !== filters.clinicId) return false;
          if (filters.doctorId && r.doctorId !== filters.doctorId) return false;
          if (filters.patientId && r.patientId !== filters.patientId) return false;
          return true;
        })
      );
    }
    return apiRequest<MedicalRecord[]>('/medical-records');
  },

  async saveConsultation(input: Parameters<typeof demoStore.saveConsultation>[0]) {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.saveConsultation(input));
    }
    return apiRequest('/consultations', { method: 'POST', body: input });
  },
};
