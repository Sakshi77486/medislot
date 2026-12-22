import { API_BASE_URL, apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Prescription } from '@/src/types';

export const prescriptionsApi = {
  async downloadPdf(prescriptionId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/prescriptions/${prescriptionId}/pdf`, {
      credentials: 'include',
      headers: { 'X-Requested-With': 'MediSlot-Web' },
    });
    if (!response.ok) throw new Error('Unable to download prescription PDF.');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `prescription-${prescriptionId}.pdf`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  },
  async list(filters: { clinicId?: string; doctorId?: string; patientId?: string }): Promise<Prescription[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.prescriptions.filter((p) => {
          if (filters.clinicId && p.clinicId !== filters.clinicId) return false;
          if (filters.doctorId && p.doctorId !== filters.doctorId) return false;
          if (filters.patientId && p.patientId !== filters.patientId) return false;
          return true;
        })
      );
    }
    return apiRequest<Prescription[]>('/prescriptions');
  },
};
