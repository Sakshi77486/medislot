import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Patient } from '@/src/types';

export const patientsApi = {
  async listByClinic(clinicId: string, query?: string): Promise<Patient[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.patients.filter((p) => {
          if (!p.clinicIds.includes(clinicId)) return false;
          if (query) {
            const q = query.toLowerCase();
            return (
              p.fullName.toLowerCase().includes(q) ||
              p.patientNumber.toLowerCase().includes(q) ||
              p.phone.includes(q)
            );
          }
          return true;
        })
      );
    }
    return apiRequest<Patient[]>(`/clinics/${clinicId}/patients`);
  },

  async listAllAdmin(query?: string): Promise<Patient[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.patients.filter((p) => {
          if (!query) return true;
          const q = query.toLowerCase();
          return (
            p.fullName.toLowerCase().includes(q) ||
            p.patientNumber.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q)
          );
        })
      );
    }
    return apiRequest<Patient[]>('/super-admin/patients');
  },

  async getByUserId(userId: string): Promise<Patient | null> {
    if (IS_DEMO_MODE) {
      return simulateLatency(
        () => demoStore.patients.find((p) => p.userId === userId) ?? demoStore.patients[0] ?? null
      );
    }
    return apiRequest<Patient>('/patients/me');
  },

  async create(input: Parameters<typeof demoStore.createPatient>[0]): Promise<Patient> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.createPatient(input));
    }
    return apiRequest<Patient>('/patients', { method: 'POST', body: input });
  },

  async updateProfile(patientId: string, patch: Partial<Patient>): Promise<Patient> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const idx = demoStore.patients.findIndex((p) => p.id === patientId);
        if (idx === -1) throw new Error('Patient profile not found.');
        demoStore.patients[idx] = { ...demoStore.patients[idx], ...patch };
        return demoStore.patients[idx];
      });
    }
    return apiRequest<Patient>(`/patients/${patientId}`, { method: 'PATCH', body: patch });
  },
};
