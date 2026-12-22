import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { notificationsApi } from '@/src/api/notifications.api';
import { ROLE_LABELS } from '@/src/lib/constants';
import { formatDateTimeDisplay } from '@/src/utils/format';

export interface PortalNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

interface PortalLayoutProps {
  portalTitle: string;
  navItems: PortalNavItem[];
  breadcrumbs: { label: string; to?: string }[];
  children: React.ReactNode;
}

export function PortalLayout({
  portalTitle,
  navItems,
  breadcrumbs,
  children,
}: PortalLayoutProps) {
  const { user, session, activeClinicId, activeClinic, setActiveClinicId, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', user?.role, activeClinicId],
    queryFn: () => notificationsApi.list(user!.role, activeClinicId || undefined),
    enabled: Boolean(user),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = (notificationsQuery.data ?? []).filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const profileRoute =
    user?.role === 'SUPER_ADMIN'
      ? '/super-admin/profile'
      : user?.role === 'CLINIC_OWNER'
      ? '/clinic/profile'
      : user?.role === 'DOCTOR'
      ? '/doctor/profile'
      : user?.role === 'RECEPTIONIST'
      ? '/reception/profile'
      : '/patient/profile';

  const notifRoute =
    user?.role === 'SUPER_ADMIN'
      ? '/super-admin/notifications'
      : user?.role === 'CLINIC_OWNER'
      ? '/clinic/notifications'
      : user?.role === 'DOCTOR'
      ? '/doctor/notifications'
      : user?.role === 'RECEPTIONIST'
      ? '/reception/notifications'
      : '/patient/notifications';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#123B32] text-white">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <NavLink to="/" className="flex items-center gap-2 font-display font-bold text-lg tracking-tight">
          <span>MediSlot</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 py-3 border-b border-white/10">
        <p className="text-xs text-white/70 font-medium">{portalTitle}</p>
        {user && (
          <p className="text-xs text-white/90 mt-0.5 truncate font-medium">
            {ROLE_LABELS[user.role]}
          </p>
        )}
      </div>

      {user && user.clinicMemberships.length > 1 && (
        <div className="px-4 py-3 border-b border-white/10">
          <label
            htmlFor="clinic-switcher"
            className="block text-[11px] font-medium text-white/70 mb-1.5"
          >
            Active Clinic Branch
          </label>
          <div className="relative">
            <select
              id="clinic-switcher"
              value={activeClinicId}
              onChange={(e) => {
                setActiveClinicId(e.target.value);
                queryClient.invalidateQueries();
              }}
              className="w-full appearance-none bg-[#1D5B4A] text-white text-xs font-medium rounded-lg px-3 py-2 pr-8 border border-white/15 focus:outline-none focus:ring-2 focus:ring-[#45A88D]"
            >
              {user.clinicMemberships.map((m) => (
                <option key={m.clinicId} value={m.clinicId}>
                  {m.clinicName} ({m.city})
                </option>
              ))}
            </select>
            <ChevronDown className="h-3.5 w-3.5 text-white/70 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      )}

      {user && user.clinicMemberships.length === 1 && activeClinic && (
        <div className="px-5 py-3 border-b border-white/10 flex items-center gap-2.5">
          <Building2 className="h-4 w-4 text-[#45A88D] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{activeClinic.clinicName}</p>
            <p className="text-[11px] text-white/65">{activeClinic.city}</p>
          </div>
        </div>
      )}

      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#1D5B4A] text-white'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`
            }
          >
            <span className="shrink-0 opacity-90" aria-hidden="true">
              {item.icon}
            </span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9F7] text-[#17231F]">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 border-r border-[#E5EBE7] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#17231F]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[270px] max-w-[85vw] h-full shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5EBE7] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation drawer"
              className="lg:hidden p-2 rounded-lg text-[#17231F] hover:bg-[#F7F9F7]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.label}>
                  {idx > 0 && <span className="text-[#66736D]">/</span>}
                  {crumb.to ? (
                    <NavLink
                      to={crumb.to}
                      className="text-[#66736D] hover:text-[#123B32] truncate"
                    >
                      {crumb.label}
                    </NavLink>
                  ) : (
                    <span className="font-medium text-[#17231F] truncate">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {session?.isDemoSession && (
              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-[#C7A96B]/15 text-[#755A21] border border-[#C7A96B]/40 whitespace-nowrap">
                Demo Data Mode
              </span>
            )}

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative p-2 rounded-lg border border-[#E5EBE7] bg-white hover:bg-[#F7F9F7] text-[#17231F] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-[#DC4545] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E5EBE7] rounded-xl shadow-lg overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#E5EBE7] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#17231F]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(notifRoute);
                      }}
                      className="text-xs font-medium text-[#1D5B4A] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E5EBE7]">
                    {(notificationsQuery.data ?? []).length === 0 ? (
                      <p className="p-4 text-xs text-[#66736D]">No notifications right now.</p>
                    ) : (
                      (notificationsQuery.data ?? []).slice(0, 5).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (!item.isRead) markReadMutation.mutate(item.id);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F7F9F7] transition-colors cursor-pointer ${
                            item.isRead ? 'opacity-70' : 'bg-[#F7F9F7]/60'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#17231F]">{item.title}</p>
                          <p className="text-xs text-[#66736D] mt-0.5 line-clamp-2">
                            {item.message}
                          </p>
                          <p className="text-[11px] text-[#66736D] mt-1 tabular-nums">
                            {formatDateTimeDisplay(item.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User profile dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-lg border border-[#E5EBE7] bg-white hover:bg-[#F7F9F7] cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-[#123B32] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {user?.fullName.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:block text-left">
                  <span className="block text-xs font-semibold text-[#17231F] max-w-[130px] truncate">
                    {user?.fullName}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#66736D]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-[#E5EBE7] rounded-xl shadow-lg py-1 z-40">
                  <div className="px-4 py-2 border-b border-[#E5EBE7]">
                    <p className="text-xs font-semibold text-[#17231F] truncate">{user?.fullName}</p>
                    <p className="text-[11px] text-[#66736D] truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate(profileRoute);
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-[#17231F] hover:bg-[#F7F9F7] cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#66736D]" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-[#DC4545] hover:bg-[#F7F9F7] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
