import React from 'react';
import {
  Bell,
  Calendar,
  CalendarDays,
  Clock,
  FileText,
  LayoutDashboard,
  ListOrdered,
  Pill,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '@/src/components/layout/PortalLayout';

const DOCTOR_NAV: PortalNavItem[] = [
  { to: '/doctor/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/doctor/appointments', label: 'My Appointments', icon: <Calendar className="h-4 w-4" /> },
  { to: '/doctor/calendar', label: 'Calendar', icon: <CalendarDays className="h-4 w-4" /> },
  { to: '/doctor/queue', label: 'Patient Queue', icon: <ListOrdered className="h-4 w-4" /> },
  { to: '/doctor/patients', label: 'My Patients', icon: <Users className="h-4 w-4" /> },
  { to: '/doctor/medical-records', label: 'Medical Records', icon: <FileText className="h-4 w-4" /> },
  { to: '/doctor/prescriptions', label: 'Prescriptions', icon: <Pill className="h-4 w-4" /> },
  { to: '/doctor/availability', label: 'Availability', icon: <Clock className="h-4 w-4" /> },
  { to: '/doctor/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/doctor/profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export function DoctorLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PortalLayout
      portalTitle="Doctor Clinical Workspace"
      navItems={DOCTOR_NAV}
      breadcrumbs={[
        { label: 'Doctor Portal', to: '/doctor/dashboard' },
        { label: title },
      ]}
    >
      {children}
    </PortalLayout>
  );
}
