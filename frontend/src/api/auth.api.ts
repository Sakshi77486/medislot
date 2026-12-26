import { apiRequest, ApiError, IS_DEMO_MODE, simulateLatency } from './client';
import { demoStore } from '@/src/services/demoStore';
import type { AuthSession, User, UserRole } from '@/src/types';

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterPatientInput {
  accountType: 'PATIENT';
  fullName: string;
  email: string;
  phone: string;
  password: string;
  procedureName: string;
}

export interface RegisterClinicOwnerInput {
  accountType: 'CLINIC_OWNER';
  fullName: string;
  email: string;
  phone: string;
  password: string;
  clinicName: string;
  city: string;
  state: string;
}

export type RegisterInput = RegisterPatientInput | RegisterClinicOwnerInput;

export const authApi = {
  async getSession(): Promise<AuthSession | null> {
    if (IS_DEMO_MODE) return null;
    try {
      const response = await apiRequest<{ user: User; expiresAt?: string }>('/auth/me');
      return {
        user: response.user,
        isDemoSession: false,
        expiresAt: response.expiresAt ?? new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  async login(credentials: LoginCredentials): Promise<AuthSession> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const matched = demoStore.users.find(
          (u) => u.email.toLowerCase() === credentials.email.toLowerCase()
        );
        if (!matched) {
          throw new Error(
            'Demo account not found for that email. Use one of the Demo Role Sign-In buttons below or enter a listed demo email.'
          );
        }
        return {
          user: matched,
          isDemoSession: true,
          expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
        };
      });
    }
    return apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: credentials,
    });
  },

  async demoSignIn(role: UserRole): Promise<AuthSession> {
    return simulateLatency(() => {
      const user = demoStore.users.find((u) => u.role === role);
      if (!user) throw new Error(`Demo profile for ${role} unavailable.`);
      return {
        user,
        isDemoSession: true,
        expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      };
    });
  },

  async register(input: RegisterInput): Promise<{ message: string; user: User }> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => {
        const exists = demoStore.users.some(
          (u) => u.email.toLowerCase() === input.email.toLowerCase()
        );
        if (exists) {
          throw new Error('An account with this email already exists.');
        }

        const newUser: User = {
          id: `usr_${Date.now()}`,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          role: input.accountType,
          status: 'ACTIVE',
          emailVerified: false,
          clinicMemberships: [],
          createdAt: new Date().toISOString(),
        };

        if (input.accountType === 'CLINIC_OWNER') {
          const clinicId = `cln_${Date.now()}`;
          demoStore.clinics.unshift({
            id: clinicId,
            name: input.clinicName,
            slug: input.clinicName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            email: input.email,
            phone: input.phone,
            address: 'Address pending setup',
            city: input.city,
            state: input.state,
            pinCode: '560001',
            country: 'India',
            timezone: 'Asia/Kolkata',
            status: 'PENDING_APPROVAL',
            imageUrl: '/src/assets/images/clinic_showcase_1_1796488994399.jpg',
            specializations: ['General Medicine'],
            ownerId: newUser.id,
            ownerName: newUser.fullName,
            workingHours: demoStore.clinics[0].workingHours,
            holidays: [],
            cancellationPolicy: 'Free cancellation up to 4 hours before slot.',
            allowOnlineBooking: false,
            defaultSlotDurationMin: 20,
            subscriptionPlanId: 'pln_starter',
            subscriptionPlanName: 'Starter Practice',
            subscriptionStatus: 'TRIALING',
            createdAt: new Date().toISOString(),
            isDemoData: true,
          });
          newUser.clinicMemberships.push({
            clinicId,
            clinicName: input.clinicName,
            role: 'CLINIC_OWNER',
            city: input.city,
            isPrimary: true,
          });
        } else {
          demoStore.patients.unshift({
            id: `pat_${Date.now()}`,
            patientNumber: `MS-IND-${1070 + demoStore.patients.length}`,
            userId: newUser.id,
            clinicIds: [],
            fullName: input.fullName,
            email: input.email,
            phone: input.phone,
            dateOfBirth: '1992-01-01',
            gender: 'OTHER',
            bloodGroup: 'O+',
            address: '',
            city: 'Bengaluru',
            emergencyContactName: '',
            emergencyContactPhone: '',
            allergies: [],
            chronicConditions: [],
            status: 'ACTIVE',
            createdAt: new Date().toISOString(),
            isDemoData: true,
          });
        }

        demoStore.users.unshift(newUser);
        return {
          message:
            'Demo account created in memory. Please verify your email address to complete setup.',
          user: newUser,
        };
      });
    }

    return apiRequest('/auth/register', { method: 'POST', body: input });
  },

  async logout(): Promise<void> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => undefined, 60);
    }
    await apiRequest('/auth/logout', { method: 'POST' });
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => ({
        message: `If an account exists for ${email}, a password reset link has been queued (Demo Mode).`,
      }));
    }
    return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => ({
        message: 'Password updated successfully (Demo Mode). You may now sign in.',
      }));
    }
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { token, password: newPassword },
    });
  },

  async verifyEmail(token: string): Promise<{ message: string }> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => ({
        message: 'Email verification confirmed (Demo Mode).',
      }));
    }
    return apiRequest('/auth/verify-email', { method: 'POST', body: { token } });
  },

  async savePatientOnboarding(input: {
    procedureName?: string;
    preferredDoctorId: string;
  }): Promise<{ message: string }> {
    if (IS_DEMO_MODE) {
      return simulateLatency(() => ({ message: 'Patient onboarding saved.' }));
    }
    return apiRequest('/auth/patient-onboarding', {
      method: 'PATCH',
      body: input,
    });
  },
};
