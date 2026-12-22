import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Appointment, AppointmentStatus, UserRole } from '@/src/types';

export const appointmentsApi = {
  async accept(appointmentId: string): Promise<Appointment> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.transitionAppointmentStatus(appointmentId, 'CONFIRMED'));
    }
    return apiRequest<Appointment>(`/appointments/${appointmentId}/accept`, { method: 'PATCH', body: {} });
  },
  async reject(appointmentId: string, reason?: string): Promise<Appointment> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.transitionAppointmentStatus(appointmentId, 'CANCELLED'));
    }
    return apiRequest<Appointment>(`/appointments/${appointmentId}/reject`, { method: 'PATCH', body: { reason } });
  },
  async proposeAlternative(appointmentId: string, date: string, startTime: string, reason?: string): Promise<Appointment> {
    return apiRequest<Appointment>(`/appointments/${appointmentId}/propose-alternative`, {
      method: 'PATCH',
      body: { date, startTime, reason },
    });
  },
  async acceptAlternative(appointmentId: string): Promise<Appointment> {
    return apiRequest<Appointment>(`/appointments/${appointmentId}/accept-alternative`, { method: 'PATCH', body: {} });
  },
  async list(filters?: {
    clinicId?: string;
    doctorId?: string;
    patientId?: string;
    date?: string;
    status?: AppointmentStatus;
    query?: string;
  }): Promise<Appointment[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.appointments.filter((a) => {
          if (filters?.clinicId && a.clinicId !== filters.clinicId) return false;
          if (filters?.doctorId && a.doctorId !== filters.doctorId) return false;
          if (filters?.patientId && a.patientId !== filters.patientId) return false;
          if (filters?.date && a.date !== filters.date) return false;
          if (filters?.status && a.status !== filters.status) return false;
          if (filters?.query) {
            const q = filters.query.toLowerCase();
            return (
              a.patientName.toLowerCase().includes(q) ||
              a.bookingCode.toLowerCase().includes(q) ||
              a.doctorName.toLowerCase().includes(q)
            );
          }
          return true;
        })
      );
    }
    return apiRequest<Appointment[]>('/appointments');
  },

  async create(input: Parameters<typeof demoStore.bookAppointment>[0]): Promise<Appointment> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.bookAppointment(input));
    }
    return apiRequest<Appointment>('/appointments', { method: 'POST', body: input });
  },

  async transitionStatus(
    appointmentId: string,
    status: AppointmentStatus,
    actor?: { name: string; role: UserRole }
  ): Promise<Appointment> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.transitionAppointmentStatus(appointmentId, status, actor));
    }
    return apiRequest<Appointment>(`/appointments/${appointmentId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  async reschedule(appointmentId: string, date: string, startTime: string): Promise<Appointment> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const apt = demoStore.appointments.find((a) => a.id === appointmentId);
        if (!apt) throw new Error('Appointment not found.');
        const slots = demoStore.getAvailableSlots(apt.doctorId, apt.clinicId, date);
        const target = slots.find((s) => s.startTime === startTime && s.available);
        if (!target) throw new Error('Requested reschedule slot is unavailable.');
        apt.date = date;
        apt.startTime = target.startTime;
        apt.endTime = target.endTime;
        return apt;
      });
    }
    return apiRequest<Appointment>(`/appointments/${appointmentId}/reschedule`, {
      method: 'PATCH',
      body: { date, startTime },
    });
  },
};
