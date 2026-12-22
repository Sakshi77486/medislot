import { API_BASE_URL, apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Invoice } from '@/src/types';

export const invoicesApi = {
  async downloadPdf(invoiceId: string): Promise<void> {
    const url = `${API_BASE_URL}/invoices/${invoiceId}/pdf`;
    const response = await fetch(url, { credentials: 'include', headers: { 'X-Requested-With': 'MediSlot-Web' } });
    if (!response.ok) throw new Error('Unable to download invoice PDF.');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `invoice-${invoiceId}.pdf`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  },
  async list(filters: { clinicId?: string; patientId?: string }): Promise<Invoice[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.invoices.filter((i) => {
          if (filters.clinicId && i.clinicId !== filters.clinicId) return false;
          if (filters.patientId && i.patientId !== filters.patientId) return false;
          return true;
        })
      );
    }
    return apiRequest<Invoice[]>('/invoices');
  },

  async create(input: Parameters<typeof demoStore.createInvoice>[0]): Promise<Invoice> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.createInvoice(input));
    }
    return apiRequest<Invoice>('/invoices', { method: 'POST', body: input });
  },
};
