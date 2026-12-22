import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { CLINIC_IMAGES } from '@/src/lib/constants';
import { demoStore } from '@/src/services/demoStore';
import type { Doctor, DoctorClinicAffiliation, DoctorException, TimeSlot } from '@/src/types';

export interface DoctorFilterParams {
  city?: string;
  state?: string;
  specialization?: string;
  maxFee?: number;
  clinicId?: string;
  availableToday?: boolean;
  query?: string;
}

export const doctorsApi = {
  async listPublic(filters?: DoctorFilterParams): Promise<Doctor[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const today = new Date().toISOString().slice(0, 10);
        return demoStore.doctors.filter((doc) => {
          if (doc.status !== 'ACTIVE') return false;
          if (
            filters?.specialization &&
            doc.specialization.toLowerCase() !== filters.specialization.toLowerCase()
          ) {
            return false;
          }
          if (filters?.clinicId && !doc.affiliations.some((a) => a.clinicId === filters.clinicId && a.isActive)) {
            return false;
          }
          if (
            filters?.city &&
            !doc.affiliations.some((a) => a.city.toLowerCase() === filters.city!.toLowerCase() && a.isActive)
          ) {
            return false;
          }
          if (
            filters?.state &&
            !doc.affiliations.some((a) => a.state.toLowerCase() === filters.state!.toLowerCase() && a.isActive)
          ) {
            return false;
          }
          if (
            filters?.maxFee !== undefined &&
            !doc.affiliations.some((a) => a.consultationFee <= filters.maxFee! && a.isActive)
          ) {
            return false;
          }
          if (filters?.availableToday) {
            const hasSlots = doc.affiliations.some(
              (a) => demoStore.getAvailableSlots(doc.id, a.clinicId, today).some((s) => s.available)
            );
            if (!hasSlots) return false;
          }
          if (filters?.query) {
            const q = filters.query.toLowerCase();
            const match =
              doc.fullName.toLowerCase().includes(q) ||
              doc.specialization.toLowerCase().includes(q) ||
              doc.qualification.toLowerCase().includes(q) ||
              doc.affiliations.some((a) => a.clinicName.toLowerCase().includes(q));
            if (!match) return false;
          }
          return true;
        });
      });
    }
    const params = new URLSearchParams();
    if (filters?.specialization) params.set("specialization", filters.specialization);
    if (filters?.clinicId) params.set("clinicId", filters.clinicId);
    if (filters?.city) params.set("city", filters.city);
    if (filters?.state) params.set("state", filters.state);
    if (filters?.maxFee !== undefined) params.set("maxFee", String(filters.maxFee));
    if (filters?.query) params.set("q", filters.query);
    if (filters?.availableToday) params.set("availableToday", "true");
    return apiRequest<Doctor[]>(`/public/doctors?${params.toString()}`);
  },

  async listByClinic(clinicId: string): Promise<Doctor[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.doctors.filter((d) => d.affiliations.some((a) => a.clinicId === clinicId))
      );
    }
    return apiRequest<Doctor[]>(`/clinics/${clinicId}/doctors`);
  },

  async getById(doctorId: string): Promise<Doctor | null> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.doctors.find((d) => d.id === doctorId) ?? null);
    }
    return apiRequest<Doctor>(`/doctors/${doctorId}`);
  },

  async getAvailableSlots(doctorId: string, clinicId: string, date: string): Promise<TimeSlot[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.getAvailableSlots(doctorId, clinicId, date), 80);
    }
    return apiRequest<TimeSlot[]>(
      `/doctors/${doctorId}/availability?clinicId=${encodeURIComponent(clinicId)}&date=${encodeURIComponent(date)}`
    );
  },

  async createOrAssignDoctor(input: {
    clinicId: string;
    fullName: string;
    email: string;
    phone: string;
    qualification: string;
    specialization: string;
    registrationNumber: string;
    experienceYears: number;
    consultationFee: number;
    slotDurationMin: number;
  }): Promise<Doctor> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const clinic = demoStore.clinics.find((c) => c.id === input.clinicId);
        if (!clinic) throw new Error('Clinic not found.');
        const newDoc: Doctor = {
          id: `doc_${Date.now()}`,
          userId: `usr_doc_${Date.now()}`,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          qualification: input.qualification,
          specialization: input.specialization,
          registrationNumber: input.registrationNumber,
          experienceYears: input.experienceYears,
          bio: `${input.specialization} specialist practicing at ${clinic.name}.`,
          languages: ['English', 'Hindi'],
          avatarUrl: CLINIC_IMAGES.doctor2,
          status: 'ACTIVE',
          reviewCount: 0,
          averageRating: null,
          affiliations: [
            {
              clinicId: clinic.id,
              clinicName: clinic.name,
              city: clinic.city,
              state: clinic.state,
              consultationFee: input.consultationFee,
              slotDurationMin: input.slotDurationMin,
              isActive: true,
              weeklySchedule: demoStore.doctors[0].affiliations[0].weeklySchedule,
            },
          ],
          exceptions: [],
          isDemoData: true,
        };
        demoStore.doctors.unshift(newDoc);
        return newDoc;
      });
    }
    return apiRequest<Doctor>(`/clinics/${input.clinicId}/doctors`, { method: 'POST', body: input });
  },

  async updateAffiliation(
    doctorId: string,
    clinicId: string,
    patch: Partial<DoctorClinicAffiliation>
  ): Promise<Doctor> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const doc = demoStore.doctors.find((d) => d.id === doctorId);
        if (!doc) throw new Error('Doctor not found.');
        const aff = doc.affiliations.find((a) => a.clinicId === clinicId);
        if (!aff) throw new Error('Affiliation not found.');
        Object.assign(aff, patch);
        return doc;
      });
    }
    return apiRequest<Doctor>(`/doctors/${doctorId}/affiliations/${clinicId}`, {
      method: 'PATCH',
      body: patch,
    });
  },

  async addException(input: Omit<DoctorException, 'id'>): Promise<DoctorException> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.addDoctorException(input));
    }
    return apiRequest<DoctorException>(`/doctors/${input.doctorId}/exceptions`, {
      method: 'POST',
      body: input,
    });
  },
};
