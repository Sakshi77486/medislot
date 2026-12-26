import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

import { HomePage } from '@/src/features/public/HomePage';
import { FindDoctorsPage } from '@/src/features/public/FindDoctorsPage';
import { DoctorDetailsPage } from '@/src/features/public/DoctorDetailsPage';
import { FindClinicsPage } from '@/src/features/public/FindClinicsPage';
import { ClinicDetailsPage } from '@/src/features/public/ClinicDetailsPage';
import {
  ContactPage,
  ForClinicsPage,
  HowItWorksPage,
  PricingPage,
} from '@/src/features/public/InfoPages';

import {
  AccessDeniedPage,
  ForgotPasswordPage,
  LoginPage,
  PatientDoctorSelectionPage,
  RegisterPage,
  ResetPasswordPage,
  SessionExpiredPage,
  VerifyEmailPage,
} from '@/src/features/auth/AuthPages';

import { SharedNotificationsPage } from '@/src/components/shared/NotificationsPage';
import { SharedProfilePage } from '@/src/components/shared/ProfilePage';

import { SuperAdminLayout } from '@/src/features/super-admin/SuperAdminLayout';
import { SuperAdminDashboard } from '@/src/features/super-admin/SuperAdminDashboard';
import {
  SuperAdminClinicsPage,
  SuperAdminUsersPage,
} from '@/src/features/super-admin/SuperAdminClinics';
import {
  SuperAdminAnalyticsPage,
  SuperAdminAuditLogsPage,
  SuperAdminDoctorsPage,
  SuperAdminPatientsPage,
  SuperAdminPaymentsPage,
  SuperAdminPlansPage,
  SuperAdminSettingsPage,
  SuperAdminSubscriptionsPage,
} from '@/src/features/super-admin/SuperAdminOperations';

import { ClinicLayout } from '@/src/features/clinic/ClinicLayout';
import { ClinicDashboard } from '@/src/features/clinic/ClinicDashboard';
import {
  ClinicAppointmentsPage,
  ClinicCalendarPage,
} from '@/src/features/clinic/ClinicAppointmentsPage';
import {
  ClinicDoctorsPage,
  ClinicPatientsPage,
  ClinicStaffPage,
} from '@/src/features/clinic/ClinicPeoplePages';
import {
  ClinicInvoicesPage,
  ClinicMedicalRecordsPage,
  ClinicPaymentsPage,
  ClinicPrescriptionsPage,
  ClinicQueuePage,
  ClinicReportsPage,
  ClinicSettingsPage,
  ClinicSubscriptionPage,
} from '@/src/features/clinic/ClinicOperationsPages';

import { DoctorLayout } from '@/src/features/doctor/DoctorLayout';
import { DoctorDashboard } from '@/src/features/doctor/DoctorDashboard';
import {
  DoctorAppointmentsPage,
  DoctorAvailabilityPage,
  DoctorCalendarPage,
  DoctorMedicalRecordsPage,
  DoctorPatientsPage,
  DoctorPrescriptionsPage,
  DoctorQueuePage,
} from '@/src/features/doctor/DoctorPages';

import { ReceptionLayout } from '@/src/features/receptionist/ReceptionLayout';
import { ReceptionDashboard } from '@/src/features/receptionist/ReceptionDashboard';
import { ReceptionBookingPage } from '@/src/features/receptionist/ReceptionBookingPage';
import {
  ReceptionAppointmentsPage,
  ReceptionBillingPage,
  ReceptionInvoicesPage,
  ReceptionPatientsPage,
  ReceptionQueuePage,
  ReceptionWalkInPage,
} from '@/src/features/receptionist/ReceptionOperationsPages';

import { PatientLayout } from '@/src/features/patient/PatientLayout';
import { PatientDashboard } from '@/src/features/patient/PatientDashboard';
import { PatientBookingPage } from '@/src/features/patient/PatientBookingPage';
import {
  PatientAppointmentsPage,
  PatientFindClinicsPage,
  PatientFindDoctorsPage,
  PatientInvoicesPage,
  PatientMedicalRecordsPage,
  PatientPrescriptionsPage,
  PatientProfilePage,
  PatientHealthSupportPage,
} from '@/src/features/patient/PatientPages';

export function AppRouter() {
  return (
    <Routes>
      {/* Public Website */}
      <Route path="/" element={<HomePage />} />
      <Route path="/find-doctors" element={<FindDoctorsPage />} />
      <Route path="/doctors/:doctorId" element={<DoctorDetailsPage />} />
      <Route path="/find-clinics" element={<FindClinicsPage />} />
      <Route path="/clinics/:clinicId" element={<ClinicDetailsPage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/for-clinics" element={<ForClinicsPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/contact" element={<ContactPage />} />

      {/* Authentication */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/access-denied" element={<AccessDeniedPage />} />
      <Route path="/session-expired" element={<SessionExpiredPage />} />

      {/* Super Admin Portal */}
      <Route
        path="/super-admin/*"
        element={
          <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
            <Routes>
              <Route path="dashboard" element={<SuperAdminDashboard />} />
              <Route path="clinics" element={<SuperAdminClinicsPage />} />
              <Route path="users" element={<SuperAdminUsersPage />} />
              <Route path="doctors" element={<SuperAdminDoctorsPage />} />
              <Route path="patients" element={<SuperAdminPatientsPage />} />
              <Route path="subscriptions" element={<SuperAdminSubscriptionsPage />} />
              <Route path="plans" element={<SuperAdminPlansPage />} />
              <Route path="payments" element={<SuperAdminPaymentsPage />} />
              <Route path="analytics" element={<SuperAdminAnalyticsPage />} />
              <Route path="audit-logs" element={<SuperAdminAuditLogsPage />} />
              <Route path="settings" element={<SuperAdminSettingsPage />} />
              <Route
                path="notifications"
                element={
                  <SuperAdminLayout title="Notifications">
                    <SharedNotificationsPage />
                  </SuperAdminLayout>
                }
              />
              <Route
                path="profile"
                element={
                  <SuperAdminLayout title="Profile">
                    <SharedProfilePage />
                  </SuperAdminLayout>
                }
              />
              <Route path="*" element={<Navigate to="/super-admin/dashboard" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      {/* Clinic Owner Portal */}
      <Route
        path="/clinic/*"
        element={
          <ProtectedRoute allowedRoles={['CLINIC_OWNER']}>
            <Routes>
              <Route path="dashboard" element={<ClinicDashboard />} />
              <Route path="appointments" element={<ClinicAppointmentsPage />} />
              <Route path="calendar" element={<ClinicCalendarPage />} />
              <Route path="doctors" element={<ClinicDoctorsPage />} />
              <Route path="patients" element={<ClinicPatientsPage />} />
              <Route path="staff" element={<ClinicStaffPage />} />
              <Route path="queue" element={<ClinicQueuePage />} />
              <Route path="medical-records" element={<ClinicMedicalRecordsPage />} />
              <Route path="prescriptions" element={<ClinicPrescriptionsPage />} />
              <Route path="invoices" element={<ClinicInvoicesPage />} />
              <Route path="payments" element={<ClinicPaymentsPage />} />
              <Route path="subscription" element={<ClinicSubscriptionPage />} />
              <Route path="reports" element={<ClinicReportsPage />} />
              <Route path="settings" element={<ClinicSettingsPage />} />
              <Route
                path="notifications"
                element={
                  <ClinicLayout title="Notifications">
                    <SharedNotificationsPage />
                  </ClinicLayout>
                }
              />
              <Route
                path="profile"
                element={
                  <ClinicLayout title="Profile">
                    <SharedProfilePage />
                  </ClinicLayout>
                }
              />
              <Route path="*" element={<Navigate to="/clinic/dashboard" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      {/* Doctor Portal */}
      <Route
        path="/doctor/*"
        element={
          <ProtectedRoute allowedRoles={['DOCTOR']}>
            <Routes>
              <Route path="dashboard" element={<DoctorDashboard />} />
              <Route path="appointments" element={<DoctorAppointmentsPage />} />
              <Route path="calendar" element={<DoctorCalendarPage />} />
              <Route path="queue" element={<DoctorQueuePage />} />
              <Route path="patients" element={<DoctorPatientsPage />} />
              <Route path="medical-records" element={<DoctorMedicalRecordsPage />} />
              <Route path="prescriptions" element={<DoctorPrescriptionsPage />} />
              <Route path="availability" element={<DoctorAvailabilityPage />} />
              <Route
                path="notifications"
                element={
                  <DoctorLayout title="Notifications">
                    <SharedNotificationsPage />
                  </DoctorLayout>
                }
              />
              <Route
                path="profile"
                element={
                  <DoctorLayout title="Profile">
                    <SharedProfilePage />
                  </DoctorLayout>
                }
              />
              <Route path="*" element={<Navigate to="/doctor/dashboard" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      {/* Receptionist Portal */}
      <Route
        path="/reception/*"
        element={
          <ProtectedRoute allowedRoles={['RECEPTIONIST']}>
            <Routes>
              <Route path="dashboard" element={<ReceptionDashboard />} />
              <Route path="appointments" element={<ReceptionAppointmentsPage />} />
              <Route path="book" element={<ReceptionBookingPage />} />
              <Route path="walk-ins" element={<ReceptionWalkInPage />} />
              <Route path="patients" element={<ReceptionPatientsPage />} />
              <Route path="queue" element={<ReceptionQueuePage />} />
              <Route path="check-in" element={<ReceptionQueuePage />} />
              <Route path="billing" element={<ReceptionBillingPage />} />
              <Route path="invoices" element={<ReceptionInvoicesPage />} />
              <Route path="payments" element={<ReceptionBillingPage />} />
              <Route
                path="notifications"
                element={
                  <ReceptionLayout title="Notifications">
                    <SharedNotificationsPage />
                  </ReceptionLayout>
                }
              />
              <Route
                path="profile"
                element={
                  <ReceptionLayout title="Profile">
                    <SharedProfilePage />
                  </ReceptionLayout>
                }
              />
              <Route path="*" element={<Navigate to="/reception/dashboard" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      {/* Patient Portal */}
      <Route
        path="/patient/doctor-selection"
        element={
          <ProtectedRoute allowedRoles={['PATIENT']}>
            <PatientDoctorSelectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/patient/*"
        element={
          <ProtectedRoute allowedRoles={['PATIENT']}>
            <Routes>
              <Route path="dashboard" element={<PatientDashboard />} />
              <Route path="find-doctors" element={<PatientFindDoctorsPage />} />
              <Route path="find-clinics" element={<PatientFindClinicsPage />} />
              <Route path="book-appointment" element={<PatientBookingPage />} />
              <Route path="appointments" element={<PatientAppointmentsPage />} />
              <Route path="medical-records" element={<PatientMedicalRecordsPage />} />
              <Route path="prescriptions" element={<PatientPrescriptionsPage />} />
              <Route path="health-support" element={<PatientHealthSupportPage />} />
              <Route path="invoices" element={<PatientInvoicesPage />} />
              <Route path="profile" element={<PatientProfilePage />} />
              <Route
                path="notifications"
                element={
                  <PatientLayout title="Notifications">
                    <SharedNotificationsPage />
                  </PatientLayout>
                }
              />
              <Route path="*" element={<Navigate to="/patient/dashboard" replace />} />
            </Routes>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
