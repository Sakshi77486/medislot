import React from 'react';
import {
  Activity,
  Bell,
  Building2,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Layers,
  ScrollText,
  Settings,
  Stethoscope,
  TrendingUp,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '@/src/components/layout/PortalLayout';

const SUPER_ADMIN_NAV: PortalNavItem[] = [
  { to: '/super-admin/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { to: '/super-admin/clinics', label: 'Clinics', icon: <Building2 className="h-4 w-4" /> },
  { to: '/super-admin/users', label: 'Users', icon: <Users className="h-4 w-4" /> },
  { to: '/super-admin/doctors', label: 'Doctors', icon: <Stethoscope className="h-4 w-4" /> },
  { to: '/super-admin/patients', label: 'Patients', icon: <Activity className="h-4 w-4" /> },
  { to: '/super-admin/subscriptions', label: 'Subscriptions', icon: <FileSpreadsheet className="h-4 w-4" /> },
  { to: '/super-admin/plans', label: 'Subscription Plans', icon: <Layers className="h-4 w-4" /> },
  { to: '/super-admin/payments', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
  { to: '/super-admin/analytics', label: 'Revenue Analytics', icon: <TrendingUp className="h-4 w-4" /> },
  { to: '/super-admin/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { to: '/super-admin/audit-logs', label: 'Audit Logs', icon: <ScrollText className="h-4 w-4" /> },
  { to: '/super-admin/settings', label: 'Platform Settings', icon: <Settings className="h-4 w-4" /> },
  { to: '/super-admin/profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
];

export function SuperAdminLayout({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <PortalLayout
      portalTitle="Platform Administration"
      navItems={SUPER_ADMIN_NAV}
      breadcrumbs={[
        { label: 'Super Admin', to: '/super-admin/dashboard' },
        { label: title },
      ]}
    >
      {children}
    </PortalLayout>
  );
}
