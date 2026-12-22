import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Calendar,
  CalendarDays,
  CreditCard,
  FileText,
  LayoutDashboard,
  ListOrdered,
  Pill,
  Receipt,
  Settings,
  ShieldCheck,
  Stethoscope,
  User as UserIcon,
  UserCog,
  Users,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '@/src/components/layout/PortalLayout';

const CLINIC_NAV: PortalNavItem[] = [
  { to: '/clinic/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/clinic/appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
  { to: '/clinic/calendar', label: 'Calendar', icon: <CalendarDays className="h-4 w-4" /> },
  { to: '/clinic/doctors', label: 'Doctors', icon: <Stethoscope className="h-4 w-4" /> },
  { to: '/clinic/patients', label: 'Patients', icon: <Users className="h-4 w-4" /> },
  { to: '/clinic/staff', label: 'Receptionists & Staff', icon: <UserCog className="h-4 w-4" /> },
  { to: '/clinic/queue', label: 'Queue Management', icon: <ListOrdered className="h-4 w-4" /> },
  { to: '/clinic/medical-records', label: 'Medical Records', icon: <FileText className="h-4 w-4" /> },
  { to: '/clinic/prescriptions', label: 'Prescriptions', icon: <Pill className="h-4 w-4" /> },
  { to: '/clinic/invoices', label: 'Billing & Invoices', icon: <Receipt className="h-4 w-4" /> },
  { to: '/clinic/payments', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/clinic/subscription', label: 'Subscriptions', icon: <ShieldCheck className="h-4 w-4" /> },
  { to: '/clinic/reports', label: 'Reports & Analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { to: '/clinic/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/clinic/settings', label: 'Clinic Settings', icon: <Settings className="h-4 w-4" /> },
  { to: '/clinic/profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export function ClinicLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PortalLayout
      portalTitle="Clinic Owner Portal"
      navItems={CLINIC_NAV}
      breadcrumbs={[
        { label: 'Clinic Portal', to: '/clinic/dashboard' },
        { label: title },
      ]}
    >
      {children}
    </PortalLayout>
  );
}
