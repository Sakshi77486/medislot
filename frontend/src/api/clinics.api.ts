import { apiRequest, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { Clinic, ClinicStatus, StaffMember, User, UserRole } from '@/src/types';

export const clinicsApi = {
  async listPublic(filters?: { city?: string; specialization?: string; query?: string }): Promise<Clinic[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        return demoStore.clinics.filter((c) => {
          if (c.status !== 'ACTIVE') return false;
          if (filters?.city && c.city.toLowerCase() !== filters.city.toLowerCase()) return false;
          if (
            filters?.specialization &&
            !c.specializations.some((s) => s.toLowerCase() === filters.specialization!.toLowerCase())
          ) {
            return false;
          }
          if (filters?.query) {
            const q = filters.query.toLowerCase();
            const hit =
              c.name.toLowerCase().includes(q) ||
              c.city.toLowerCase().includes(q) ||
              c.specializations.some((s) => s.toLowerCase().includes(q));
            if (!hit) return false;
          }
          return true;
        });
      });
    }
    const params = new URLSearchParams();
    if (filters?.city) params.set('city', filters.city);
    if (filters?.specialization) params.set('specialization', filters.specialization);
    if (filters?.query) params.set('q', filters.query);
    return apiRequest<Clinic[]>(`/public/clinics?${params.toString()}`);
  },

  async listAllAdmin(filters?: { status?: ClinicStatus; query?: string }): Promise<Clinic[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.clinics.filter((c) => {
          if (filters?.status && c.status !== filters.status) return false;
          if (filters?.query) {
            const q = filters.query.toLowerCase();
            return (
              c.name.toLowerCase().includes(q) ||
              c.city.toLowerCase().includes(q) ||
              c.ownerName.toLowerCase().includes(q)
            );
          }
          return true;
        })
      );
    }
    return apiRequest<Clinic[]>('/super-admin/clinics');
  },

  async getById(clinicId: string): Promise<Clinic | null> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.clinics.find((c) => c.id === clinicId) ?? null);
    }
    return apiRequest<Clinic>(`/clinics/${clinicId}`);
  },

  async updateClinic(clinicId: string, patch: Partial<Clinic>): Promise<Clinic> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const idx = demoStore.clinics.findIndex((c) => c.id === clinicId);
        if (idx === -1) throw new Error('Clinic not found.');
        demoStore.clinics[idx] = { ...demoStore.clinics[idx], ...patch };
        return demoStore.clinics[idx];
      });
    }
    return apiRequest<Clinic>(`/clinics/${clinicId}`, { method: 'PATCH', body: patch });
  },

  async updateStatus(clinicId: string, status: ClinicStatus, actorName: string): Promise<Clinic> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.updateClinicStatus(clinicId, status, actorName));
    }
    return apiRequest<Clinic>(`/super-admin/clinics/${clinicId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  async listStaff(clinicId: string): Promise<StaffMember[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => demoStore.staff.filter((s) => s.clinicId === clinicId));
    }
    return apiRequest<StaffMember[]>(`/clinics/${clinicId}/staff`);
  },

  async addStaff(input: Omit<StaffMember, 'id' | 'userId' | 'joinedAt' | 'status'>): Promise<StaffMember> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const member: StaffMember = {
          ...input,
          id: `stf_${Date.now()}`,
          userId: `usr_${Date.now()}`,
          status: 'ACTIVE',
          joinedAt: new Date().toISOString().slice(0, 10),
        };
        demoStore.staff.unshift(member);
        return member;
      });
    }
    return apiRequest<StaffMember>(`/clinics/${input.clinicId}/staff`, {
      method: 'POST',
      body: input,
    });
  },

  async toggleStaffStatus(staffId: string): Promise<StaffMember> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const s = demoStore.staff.find((item) => item.id === staffId);
        if (!s) throw new Error('Staff member not found.');
        s.status = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        return s;
      });
    }
    return apiRequest<StaffMember>(`/staff/${staffId}/toggle-status`, { method: 'PATCH' });
  },

  async listPlatformUsers(filters?: { role?: UserRole; query?: string }): Promise<User[]> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() =>
        demoStore.users.filter((u) => {
          if (filters?.role && u.role !== filters.role) return false;
          if (filters?.query) {
            const q = filters.query.toLowerCase();
            return u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
          }
          return true;
        })
      );
    }
    return apiRequest<User[]>('/super-admin/users');
  },

  async toggleUserStatus(userId: string): Promise<User> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const u = demoStore.users.find((item) => item.id === userId);
        if (!u) throw new Error('User not found.');
        u.status = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        return u;
      });
    }
    return apiRequest<User>(`/super-admin/users/${userId}/toggle-status`, { method: 'PATCH' });
  },
};
