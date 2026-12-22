import React from 'react';
import {
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  FileText,
  LayoutDashboard,
  Pill,
  Receipt,
  Stethoscope,
  HeartPulse,
  User as UserIcon,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '@/src/components/layout/PortalLayout';

const PATIENT_NAV: PortalNavItem[] = [
  { to: '/patient/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/patient/find-doctors', label: 'Find Doctors', icon: <Stethoscope className="h-4 w-4" /> },
  { to: '/patient/find-clinics', label: 'Find Clinics', icon: <Building2 className="h-4 w-4" /> },
  { to: '/patient/book-appointment', label: 'Book Appointment', icon: <CalendarPlus className="h-4 w-4" /> },
  { to: '/patient/appointments', label: 'My Appointments', icon: <Calendar className="h-4 w-4" /> },
  { to: '/patient/medical-records', label: 'Medical Records', icon: <FileText className="h-4 w-4" /> },
  { to: '/patient/prescriptions', label: 'Prescriptions', icon: <Pill className="h-4 w-4" /> },
  { to: '/patient/health-support', label: 'Follow-ups & Support', icon: <HeartPulse className="h-4 w-4" /> },
  { to: '/patient/invoices', label: 'Invoices & Payments', icon: <Receipt className="h-4 w-4" /> },
  { to: '/patient/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/patient/profile', label: 'My Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export function PatientLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PortalLayout
      portalTitle="Patient Health Portal"
      navItems={PATIENT_NAV}
      breadcrumbs={[
        { label: 'Patient Portal', to: '/patient/dashboard' },
        { label: title },
      ]}
    >
      {children}
    </PortalLayout>
  );
}
