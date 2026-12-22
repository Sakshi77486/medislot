import { format, parseISO } from 'date-fns';
import {
  DEMO_APPOINTMENTS,
  DEMO_AUDIT_LOGS,
  DEMO_CLINICS,
  DEMO_DOCTORS,
  DEMO_INVOICES,
  DEMO_MEDICAL_RECORDS,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  DEMO_PAYMENTS,
  DEMO_PLANS,
  DEMO_PLATFORM_SETTINGS,
  DEMO_PRESCRIPTIONS,
  DEMO_QUEUE,
  DEMO_STAFF,
  DEMO_SUBSCRIPTIONS,
  DEMO_USERS,
} from './demoData';
import type {
  Appointment,
  AppointmentStatus,
  AuditLog,
  Clinic,
  ClinicStatus,
  ClinicSubscription,
  Doctor,
  DoctorException,
  Invoice,
  InvoiceItem,
  MedicalRecord,
  NotificationItem,
  Patient,
  Payment,
  PaymentMethod,
  PlatformSettings,
  Prescription,
  PrescriptionItem,
  QueueEntry,
  QueueStatus,
  StaffMember,
  SubscriptionPlan,
  TimeSlot,
  User,
  UserRole,
  WorkingHoursDay,
} from '@/src/types';
import { canTransitionAppointment } from '@/src/utils/format';

function clone<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

const DAY_NAMES: WorkingHoursDay['day'][] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

class DemoStore {
  users: User[] = clone(DEMO_USERS);
  clinics: Clinic[] = clone(DEMO_CLINICS);
  doctors: Doctor[] = clone(DEMO_DOCTORS);
  patients: Patient[] = clone(DEMO_PATIENTS);
  appointments: Appointment[] = clone(DEMO_APPOINTMENTS);
  queue: QueueEntry[] = clone(DEMO_QUEUE);
  medicalRecords: MedicalRecord[] = clone(DEMO_MEDICAL_RECORDS);
  prescriptions: Prescription[] = clone(DEMO_PRESCRIPTIONS);
  invoices: Invoice[] = clone(DEMO_INVOICES);
  payments: Payment[] = clone(DEMO_PAYMENTS);
  plans: SubscriptionPlan[] = clone(DEMO_PLANS);
  subscriptions: ClinicSubscription[] = clone(DEMO_SUBSCRIPTIONS);
  staff: StaffMember[] = clone(DEMO_STAFF);
  auditLogs: AuditLog[] = clone(DEMO_AUDIT_LOGS);
  notifications: NotificationItem[] = clone(DEMO_NOTIFICATIONS);
  platformSettings: PlatformSettings = clone(DEMO_PLATFORM_SETTINGS);

  addAuditLog(entry: Omit<AuditLog, 'id' | 'timestamp'>) {
    this.auditLogs.unshift({
      ...entry,
      id: `aud_${Date.now()}`,
      timestamp: new Date().toISOString(),
    });
  }

  getAvailableSlots(doctorId: string, clinicId: string, date: string): TimeSlot[] {
    const doctor = this.doctors.find((d) => d.id === doctorId);
    const clinic = this.clinics.find((c) => c.id === clinicId);
    if (!doctor || !clinic) return [];

    // Check clinic holiday
    const holiday = clinic.holidays.find((h) => h.date === date);
    if (holiday) return [];

    const affiliation = doctor.affiliations.find((a) => a.clinicId === clinicId && a.isActive);
    if (!affiliation) return [];

    // Check doctor exceptions for this date & clinic
    const exception = doctor.exceptions.find((ex) => ex.clinicId === clinicId && ex.date === date);
    if (exception?.type === 'BLOCKED') return [];

    let startStr = '';
    let endStr = '';

    if (exception?.type === 'EXTRA_HOURS' && exception.startTime && exception.endTime) {
      startStr = exception.startTime;
      endStr = exception.endTime;
    } else {
      const dayIndex = parseISO(date).getDay();
      const dayName = DAY_NAMES[dayIndex];
      const daySched = affiliation.weeklySchedule.find((s) => s.day === dayName);
      if (!daySched || !daySched.enabled) return [];
      startStr = daySched.startTime;
      endStr = daySched.endTime;
    }

    const duration = affiliation.slotDurationMin || clinic.defaultSlotDurationMin || 20;
    const startMin = timeToMinutes(startStr);
    const endMin = timeToMinutes(endStr);

    const existingForDate = this.appointments.filter(
      (a) =>
        a.doctorId === doctorId &&
        a.date === date &&
        a.status !== 'CANCELLED' &&
        a.status !== 'NO_SHOW'
    );

    const slots: TimeSlot[] = [];
    for (let t = startMin; t + duration <= endMin; t += duration) {
      const slotStart = minutesToTime(t);
      const slotEnd = minutesToTime(t + duration);
      const conflict = existingForDate.find(
        (a) => !(timeToMinutes(a.endTime) <= t || timeToMinutes(a.startTime) >= t + duration)
      );
      slots.push({
        startTime: slotStart,
        endTime: slotEnd,
        available: !conflict,
        reason: conflict ? 'Booked' : undefined,
      });
    }
    return slots;
  }

  bookAppointment(input: {
    clinicId: string;
    doctorId: string;
    patientId: string;
    date: string;
    startTime: string;
    reasonForVisit: string;
    isWalkIn?: boolean;
  }): Appointment {
    const clinic = this.clinics.find((c) => c.id === input.clinicId);
    const doctor = this.doctors.find((d) => d.id === input.doctorId);
    const patient = this.patients.find((p) => p.id === input.patientId);
    if (!clinic || !doctor || !patient) {
      throw new Error('Selected clinic, doctor, or patient was not found.');
    }

    const affiliation = doctor.affiliations.find((a) => a.clinicId === clinic.id && a.isActive);
    if (!affiliation) {
      throw new Error('Doctor is not active at the selected clinic.');
    }

    const duration = affiliation.slotDurationMin || 20;
    const startMin = timeToMinutes(input.startTime);
    const endTime = minutesToTime(startMin + duration);

    // Server-side style overlap check preventing double booking
    const conflict = this.appointments.find(
      (a) =>
        a.doctorId === doctor.id &&
        a.date === input.date &&
        a.status !== 'CANCELLED' &&
        a.status !== 'NO_SHOW' &&
        !(timeToMinutes(a.endTime) <= startMin || timeToMinutes(a.startTime) >= startMin + duration)
    );
    if (conflict) {
      throw new Error('Slot is no longer available. Please choose another time slot.');
    }

    // Ensure patient is linked to clinic
    if (!patient.clinicIds.includes(clinic.id)) {
      patient.clinicIds.push(clinic.id);
    }

    const apt: Appointment = {
      id: `apt_${Date.now()}`,
      bookingCode: `APT-${format(new Date(), 'yyMM')}-${String(this.appointments.length + 1).padStart(3, '0')}`,
      clinicId: clinic.id,
      clinicName: clinic.name,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      doctorSpecialization: doctor.specialization,
      patientId: patient.id,
      patientNumber: patient.patientNumber,
      patientName: patient.fullName,
      patientPhone: patient.phone,
      date: input.date,
      startTime: input.startTime,
      endTime,
      status: input.isWalkIn ? 'CHECKED_IN' : 'CONFIRMED',
      consultationFee: affiliation.consultationFee,
      reasonForVisit: input.reasonForVisit,
      isWalkIn: Boolean(input.isWalkIn),
      createdAt: new Date().toISOString(),
      isDemoData: true,
    };

    this.appointments.unshift(apt);

    if (input.isWalkIn) {
      this.addToQueue({
        clinicId: clinic.id,
        doctorId: doctor.id,
        patientId: patient.id,
        appointmentId: apt.id,
        isWalkIn: true,
      });
    }

    return apt;
  }

  transitionAppointmentStatus(
    appointmentId: string,
    nextStatus: AppointmentStatus,
    actor?: { name: string; role: UserRole }
  ): Appointment {
    const apt = this.appointments.find((a) => a.id === appointmentId);
    if (!apt) throw new Error('Appointment not found.');
    if (!canTransitionAppointment(apt.status, nextStatus)) {
      throw new Error(`Invalid workflow transition from ${apt.status} to ${nextStatus}.`);
    }
    apt.status = nextStatus;

    if (nextStatus === 'CHECKED_IN') {
      const existingQueue = this.queue.find((q) => q.appointmentId === apt.id);
      if (!existingQueue) {
        this.addToQueue({
          clinicId: apt.clinicId,
          doctorId: apt.doctorId,
          patientId: apt.patientId,
          appointmentId: apt.id,
          isWalkIn: apt.isWalkIn,
        });
      }
    }

    if (actor) {
      this.addAuditLog({
        actorName: actor.name,
        actorRole: actor.role,
        action: `APPOINTMENT_${nextStatus}`,
        entity: 'Appointment',
        entityId: apt.id,
        clinicId: apt.clinicId,
        clinicName: apt.clinicName,
        ipAddress: '127.0.0.1',
      });
    }
    return apt;
  }

  addToQueue(input: {
    clinicId: string;
    doctorId: string;
    patientId: string;
    appointmentId?: string;
    isWalkIn: boolean;
    notes?: string;
  }): QueueEntry {
    const doctor = this.doctors.find((d) => d.id === input.doctorId);
    const patient = this.patients.find((p) => p.id === input.patientId);
    if (!doctor || !patient) throw new Error('Doctor or patient not found.');

    const clinicQueue = this.queue.filter((q) => q.clinicId === input.clinicId);
    const nextNum = clinicQueue.reduce((max, q) => Math.max(max, q.queueNumber), 0) + 1;

    const entry: QueueEntry = {
      id: `que_${Date.now()}`,
      queueNumber: nextNum,
      tokenCode: `T-${String(nextNum).padStart(3, '0')}`,
      clinicId: input.clinicId,
      appointmentId: input.appointmentId,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      patientId: patient.id,
      patientName: patient.fullName,
      patientNumber: patient.patientNumber,
      checkInTime: new Date().toISOString(),
      status: 'WAITING',
      isWalkIn: input.isWalkIn,
      notes: input.notes,
      isDemoData: true,
    };
    this.queue.push(entry);
    return entry;
  }

  updateQueueStatus(queueId: string, status: QueueStatus): QueueEntry {
    const entry = this.queue.find((q) => q.id === queueId);
    if (!entry) throw new Error('Queue token not found.');
    entry.status = status;

    if (entry.appointmentId) {
      const apt = this.appointments.find((a) => a.id === entry.appointmentId);
      if (apt) {
        if (status === 'IN_CONSULTATION' && apt.status === 'CHECKED_IN') {
          apt.status = 'IN_CONSULTATION';
        } else if (status === 'COMPLETED' && apt.status === 'IN_CONSULTATION') {
          apt.status = 'COMPLETED';
        } else if (status === 'CANCELLED' && apt.status !== 'COMPLETED') {
          apt.status = 'CANCELLED';
        }
      }
    }
    return entry;
  }

  createPatient(input: {
    clinicId?: string;
    fullName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    bloodGroup: string;
    city: string;
    address: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }): Patient {
    const num = 1060 + this.patients.length;
    const patient: Patient = {
      id: `pat_${Date.now()}`,
      patientNumber: `MS-IND-${num}`,
      clinicIds: input.clinicId ? [input.clinicId] : [],
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      bloodGroup: input.bloodGroup,
      address: input.address,
      city: input.city,
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      allergies: [],
      chronicConditions: [],
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      isDemoData: true,
    };
    this.patients.unshift(patient);
    return patient;
  }

  saveConsultation(input: {
    appointmentId: string;
    chiefComplaint: string;
    vitals?: MedicalRecord['vitals'];
    diagnosis: string;
    clinicalNotes: string;
    followUpRecommendation?: string;
    followUpDate?: string;
    prescriptionItems: Omit<PrescriptionItem, 'id'>[];
    generalAdvice?: string;
  }) {
    const apt = this.appointments.find((a) => a.id === input.appointmentId);
    if (!apt) throw new Error('Appointment not found.');
    const clinic = this.clinics.find((c) => c.id === apt.clinicId);
    const doctor = this.doctors.find((d) => d.id === apt.doctorId);
    if (!clinic || !doctor) throw new Error('Clinic or doctor record missing.');

    const record: MedicalRecord = {
      id: `rec_${Date.now()}`,
      clinicId: clinic.id,
      clinicName: clinic.name,
      patientId: apt.patientId,
      patientName: apt.patientName,
      patientNumber: apt.patientNumber,
      doctorId: doctor.id,
      doctorName: doctor.fullName,
      appointmentId: apt.id,
      visitDate: apt.date,
      chiefComplaint: input.chiefComplaint,
      vitals: input.vitals,
      diagnosis: input.diagnosis,
      clinicalNotes: input.clinicalNotes,
      followUpRecommendation: input.followUpRecommendation,
      createdAt: new Date().toISOString(),
      isDemoData: true,
    };
    this.medicalRecords.unshift(record);

    let prescription: Prescription | null = null;
    if (input.prescriptionItems.length > 0) {
      prescription = {
        id: `rx_${Date.now()}`,
        prescriptionCode: `RX-${format(new Date(), 'yyMM')}-${String(this.prescriptions.length + 82).padStart(3, '0')}`,
        clinicId: clinic.id,
        clinicName: clinic.name,
        clinicAddress: `${clinic.address}, ${clinic.city} ${clinic.pinCode}`,
        clinicPhone: clinic.phone,
        patientId: apt.patientId,
        patientName: apt.patientName,
        patientNumber: apt.patientNumber,
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        doctorQualification: doctor.qualification,
        doctorRegNo: doctor.registrationNumber,
        appointmentId: apt.id,
        issueDate: format(new Date(), 'yyyy-MM-dd'),
        diagnosis: input.diagnosis,
        items: input.prescriptionItems.map((item, idx) => ({
          ...item,
          id: `rxi_${Date.now()}_${idx}`,
        })),
        generalAdvice: input.generalAdvice,
        followUpDate: input.followUpDate,
        isDemoData: true,
      };
      this.prescriptions.unshift(prescription);
    }

    apt.status = 'COMPLETED';
    apt.clinicalNotes = input.clinicalNotes;
    apt.followUpDate = input.followUpDate;

    const qEntry = this.queue.find((q) => q.appointmentId === apt.id);
    if (qEntry) {
      qEntry.status = 'COMPLETED';
    }

    return { record, prescription, appointment: apt };
  }

  createInvoice(input: {
    clinicId: string;
    patientId: string;
    appointmentId?: string;
    items: Omit<InvoiceItem, 'id' | 'total'>[];
    taxPercent: number;
    discountAmount: number;
  }): Invoice {
    const clinic = this.clinics.find((c) => c.id === input.clinicId);
    const patient = this.patients.find((p) => p.id === input.patientId);
    if (!clinic || !patient) throw new Error('Clinic or patient not found.');

    const lineItems: InvoiceItem[] = input.items.map((item, idx) => ({
      id: `ii_${Date.now()}_${idx}`,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.quantity * item.unitPrice,
    }));

    const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
    const taxAmount = Math.round((subtotal * input.taxPercent) / 100);
    const totalAmount = Math.max(0, subtotal + taxAmount - input.discountAmount);

    const invoice: Invoice = {
      id: `inv_${Date.now()}`,
      invoiceNumber: `INV-${clinic.city.slice(0, 3).toUpperCase()}-${format(new Date(), 'yyMM')}-${String(this.invoices.length + 1).padStart(3, '0')}`,
      clinicId: clinic.id,
      clinicName: clinic.name,
      patientId: patient.id,
      patientName: patient.fullName,
      patientNumber: patient.patientNumber,
      appointmentId: input.appointmentId,
      issueDate: format(new Date(), 'yyyy-MM-dd'),
      dueDate: format(new Date(), 'yyyy-MM-dd'),
      items: lineItems,
      subtotal,
      taxPercent: input.taxPercent,
      taxAmount,
      discountAmount: input.discountAmount,
      totalAmount,
      paidAmount: 0,
      status: 'PENDING',
      isDemoData: true,
    };
    this.invoices.unshift(invoice);
    return invoice;
  }

  recordDemoPayment(input: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
  }): { payment: Payment; invoice: Invoice } {
    const invoice = this.invoices.find((i) => i.id === input.invoiceId);
    if (!invoice) throw new Error('Invoice not found.');

    const payment: Payment = {
      id: `pay_${Date.now()}`,
      paymentRef: `PAY-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
      clinicId: invoice.clinicId,
      clinicName: invoice.clinicName,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      type: 'CLINIC_BILLING',
      amount: input.amount,
      method: input.method,
      status: 'SUCCEEDED',
      providerReference: `DEMO_${input.method}_${Date.now()}`,
      paidAt: new Date().toISOString(),
      isSimulatedDemo: true,
    };
    this.payments.unshift(payment);

    invoice.paidAmount = Math.min(invoice.totalAmount, invoice.paidAmount + input.amount);
    invoice.status = invoice.paidAmount >= invoice.totalAmount ? 'PAID' : 'PARTIAL';

    return { payment, invoice };
  }

  updateClinicStatus(clinicId: string, status: ClinicStatus, actorName: string): Clinic {
    const clinic = this.clinics.find((c) => c.id === clinicId);
    if (!clinic) throw new Error('Clinic not found.');
    clinic.status = status;
    this.addAuditLog({
      actorName,
      actorRole: 'SUPER_ADMIN',
      action: `CLINIC_STATUS_${status}`,
      entity: 'Clinic',
      entityId: clinic.id,
      clinicId: clinic.id,
      clinicName: clinic.name,
      ipAddress: '127.0.0.1',
    });
    return clinic;
  }

  addDoctorException(exception: Omit<DoctorException, 'id'>): DoctorException {
    const doctor = this.doctors.find((d) => d.id === exception.doctorId);
    if (!doctor) throw new Error('Doctor not found.');
    const created: DoctorException = { ...exception, id: `exc_${Date.now()}` };
    doctor.exceptions.push(created);
    return created;
  }
}

export const demoStore = new DemoStore();
