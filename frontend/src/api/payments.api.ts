import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Payment, PaymentMethod } from '@/src/types';

export const paymentsApi = {
  async createRazorpayOrder(invoiceId: string): Promise<{
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
  }> {
    return apiRequest('/payments/razorpay/order', { method: 'POST', body: { invoiceId } });
  },
  async verifyRazorpayPayment(input: { orderId: string; paymentId: string; signature: string }) {
    return apiRequest('/payments/razorpay/verify', { method: 'POST', body: input });
  },
  async list(filters?: { clinicId?: string; patientId?: string; type?: Payment['type'] }): Promise<Payment[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.payments.filter((p) => {
          if (filters?.clinicId && p.clinicId !== filters.clinicId) return false;
          if (filters?.patientId && p.patientId !== filters.patientId) return false;
          if (filters?.type && p.type !== filters.type) return false;
          return true;
        })
      );
    }
    return apiRequest<Payment[]>('/payments');
  },

  async recordPayment(input: { invoiceId: string; amount: number; method: PaymentMethod }) {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.recordDemoPayment(input));
    }
    return apiRequest('/payments', { method: 'POST', body: input });
  },
};
