import React from 'react';
import {
  Bell,
  Calendar,
  CalendarPlus,
  CreditCard,
  LayoutDashboard,
  ListOrdered,
  Receipt,
  Search,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '@/src/components/layout/PortalLayout';

const RECEPTION_NAV: PortalNavItem[] = [
  { to: '/reception/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/reception/appointments', label: "Today's Appointments", icon: <Calendar className="h-4 w-4" /> },
  { to: '/reception/book', label: 'Book Appointment', icon: <CalendarPlus className="h-4 w-4" /> },
  { to: '/reception/walk-ins', label: 'Walk-in Registration', icon: <UserPlus className="h-4 w-4" /> },
  { to: '/reception/patients', label: 'Patient Search', icon: <Search className="h-4 w-4" /> },
  { to: '/reception/queue', label: 'Queue Management', icon: <ListOrdered className="h-4 w-4" /> },
  { to: '/reception/billing', label: 'Billing', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/reception/invoices', label: 'Invoices', icon: <Receipt className="h-4 w-4" /> },
  { to: '/reception/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/reception/profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export function ReceptionLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PortalLayout
      portalTitle="Front-Desk Operations"
      navItems={RECEPTION_NAV}
      breadcrumbs={[
        { label: 'Reception Portal', to: '/reception/dashboard' },
        { label: title },
      ]}
    >
      {children}
    </PortalLayout>
  );
}
