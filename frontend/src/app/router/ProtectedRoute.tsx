import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/app/providers/AuthProvider';
import type { UserRole } from '@/src/types';

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/access-denied" replace />;
  }

  if (
    user.role === 'PATIENT' &&
    location.pathname !== '/patient/doctor-selection' &&
    !localStorage.getItem(`medislot_patient_onboarding:${user.email.toLowerCase()}`)
  ) {
    return <Navigate to="/patient/doctor-selection" replace />;
  }

  return <>{children}</>;
}
