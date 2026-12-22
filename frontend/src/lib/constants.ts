import type { UserRole } from '@/src/types';

export const CLINIC_IMAGES = {
  heroInterior: '/src/assets/images/hero_clinic_interior_1796488993807.jpg',
  clinicExterior: '/src/assets/images/clinic_showcase_1_1796488994399.jpg',
  consultationRoom: '/src/assets/images/clinic_showcase_2_1796488994614.jpg',
  doctor1: '/src/assets/images/doctor_portrait_1_1796488992887.jpg',
  doctor2: '/src/assets/images/doctor_portrait_2_1796488993582.jpg',
  doctor3: '/src/assets/images/doctor_portrait_3_1796488994232.jpg',
} as const;

export const ROLE_HOME_ROUTES: Record<UserRole, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  CLINIC_OWNER: '/clinic/dashboard',
  DOCTOR: '/doctor/dashboard',
  RECEPTIONIST: '/reception/dashboard',
  PATIENT: '/patient/dashboard',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  CLINIC_OWNER: 'Clinic Owner',
  DOCTOR: 'Doctor',
  RECEPTIONIST: 'Receptionist',
  PATIENT: 'Patient',
};

export const POPULAR_SPECIALIZATIONS = [
  'General Medicine',
  'Cardiology',
  'Pediatrics',
  'Orthopedics',
  'Dermatology',
  'Gynecology',
  'ENT',
  'Ophthalmology',
] as const;

export const INDIAN_STATES = [
  'Karnataka',
  'Maharashtra',
  'Delhi NCR',
  'Tamil Nadu',
  'Telangana',
  'Gujarat',
  'West Bengal',
] as const;

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
