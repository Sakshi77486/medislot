export type UserRole =
  | 'SUPER_ADMIN'
  | 'CLINIC_OWNER'
  | 'DOCTOR'
  | 'RECEPTIONIST'
  | 'PATIENT';

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING';

export type ClinicStatus = 'ACTIVE' | 'PENDING_APPROVAL' | 'SUSPENDED' | 'REJECTED';

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ALTERNATIVE_PROPOSED'
  | 'REJECTED'
  | 'CHECKED_IN'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type QueueStatus =
  | 'WAITING'
  | 'CALLED'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'CANCELLED';

export type InvoiceStatus = 'DRAFT' | 'PENDING' | 'PARTIAL' | 'PAID' | 'CANCELLED' | 'REFUNDED';

export type PaymentMethod = 'UPI' | 'CARD' | 'CASH' | 'NET_BANKING';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export type SubscriptionStatus = 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';

export interface ClinicMembership {
  clinicId: string;
  clinicName: string;
  role: Extract<UserRole, 'CLINIC_OWNER' | 'DOCTOR' | 'RECEPTIONIST'>;
  city: string;
  isPrimary?: boolean;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  avatarUrl?: string;
  clinicMemberships: ClinicMembership[];
  createdAt: string;
}

export interface AuthSession {
  user: User;
  isDemoSession: boolean;
  expiresAt: string;
}

export interface WorkingHoursDay {
  day: 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface ClinicHoliday {
  id: string;
  date: string;
  name: string;
}

export interface Clinic {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  timezone: string;
  status: ClinicStatus;
  imageUrl: string;
  specializations: string[];
  ownerId: string;
  ownerName: string;
  workingHours: WorkingHoursDay[];
  holidays: ClinicHoliday[];
  cancellationPolicy: string;
  allowOnlineBooking: boolean;
  defaultSlotDurationMin: number;
  subscriptionPlanId: string;
  subscriptionPlanName: string;
  subscriptionStatus: SubscriptionStatus;
  createdAt: string;
  isDemoData: true;
}

export interface DoctorClinicAffiliation {
  clinicId: string;
  clinicName: string;
  city: string;
  state: string;
  consultationFee: number;
  slotDurationMin: number;
  isActive: boolean;
  weeklySchedule: {
    day: WorkingHoursDay['day'];
    enabled: boolean;
    startTime: string;
    endTime: string;
  }[];
}

export interface DoctorException {
  id: string;
  doctorId: string;
  clinicId: string;
  date: string;
  type: 'BLOCKED' | 'EXTRA_HOURS';
  startTime?: string;
  endTime?: string;
  reason: string;
}

export interface Doctor {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  qualification: string;
  specialization: string;
  registrationNumber: string;
  experienceYears: number;
  bio: string;
  languages: string[];
  avatarUrl: string;
  status: AccountStatus;
  reviewCount: number;
  averageRating: number | null;
  affiliations: DoctorClinicAffiliation[];
  exceptions: DoctorException[];
  isDemoData: true;
}

export interface Patient {
  id: string;
  patientNumber: string;
  userId?: string;
  clinicIds: string[];
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  bloodGroup: string;
  address: string;
  city: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  allergies: string[];
  chronicConditions: string[];
  status: AccountStatus;
  createdAt: string;
  isDemoData: true;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
  reason?: string;
}

export interface Appointment {
  id: string;
  bookingCode: string;
  clinicId: string;
  clinicName: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialization: string;
  patientId: string;
  patientNumber: string;
  patientName: string;
  patientPhone: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  status: AppointmentStatus;
  consultationFee: number;
  reasonForVisit: string;
  clinicalNotes?: string;
  followUpDate?: string;
  isWalkIn: boolean;
  createdAt: string;
  isDemoData: true;
}

export interface QueueEntry {
  id: string;
  queueNumber: number;
  tokenCode: string;
  clinicId: string;
  appointmentId?: string;
  doctorId: string;
  doctorName: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  checkInTime: string;
  status: QueueStatus;
  isWalkIn: boolean;
  notes?: string;
  isDemoData: true;
}

export interface MedicalRecord {
  id: string;
  clinicId: string;
  clinicName: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  visitDate: string;
  chiefComplaint: string;
  vitals?: {
    bp?: string;
    pulse?: string;
    temp?: string;
    spo2?: string;
  };
  diagnosis: string;
  clinicalNotes: string;
  followUpRecommendation?: string;
  createdAt: string;
  isDemoData: true;
}

export interface PrescriptionItem {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Prescription {
  id: string;
  prescriptionCode: string;
  clinicId: string;
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  doctorId: string;
  doctorName: string;
  doctorQualification: string;
  doctorRegNo: string;
  appointmentId?: string;
  issueDate: string;
  diagnosis: string;
  items: PrescriptionItem[];
  generalAdvice?: string;
  followUpDate?: string;
  isDemoData: true;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clinicId: string;
  clinicName: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  appointmentId?: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  isDemoData: true;
}

export interface Payment {
  id: string;
  paymentRef: string;
  clinicId: string;
  clinicName: string;
  invoiceId?: string;
  invoiceNumber?: string;
  patientId?: string;
  patientName?: string;
  type: 'CLINIC_BILLING' | 'SAAS_SUBSCRIPTION';
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  providerReference: string;
  paidAt: string;
  isSimulatedDemo: true;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  code: 'STARTER' | 'GROWTH' | 'MULTI_CLINIC' | string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxDoctors: number;
  maxStaff: number;
  maxClinics: number;
  features: string[];
  isActive: boolean;
}

export interface ClinicSubscription {
  id: string;
  clinicId: string;
  clinicName: string;
  planId: string;
  planName: string;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  amountInr: number;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entity: string;
  entityId: string;
  clinicName?: string;
  clinicId?: string;
  ipAddress: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: UserRole | 'ALL';
  clinicId?: string;
  userId?: string;
  title: string;
  message: string;
  category: 'APPOINTMENT' | 'QUEUE' | 'BILLING' | 'SYSTEM' | 'SUBSCRIPTION';
  isRead: boolean;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  userId: string;
  clinicId: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'RECEPTIONIST' | 'CLINIC_MANAGER';
  status: AccountStatus;
  shift: string;
  joinedAt: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultTimezone: string;
  defaultCurrency: 'INR';
  requireClinicApproval: boolean;
  allowPublicClinicRegistration: boolean;
  gstRatePercent: number;
}
