import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, type LoginCredentials } from '@/src/api/auth.api';
import type { AuthSession, ClinicMembership, User, UserRole } from '@/src/types';

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  activeClinicId: string;
  activeClinic: ClinicMembership | null;
  setActiveClinicId: (clinicId: string) => void;
  login: (credentials: LoginCredentials) => Promise<AuthSession>;
  demoLogin: (role: UserRole) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateCurrentUser: (patch: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Strictly in-memory session state (no tokens stored in localStorage)
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeClinicId, setActiveClinicId] = useState<string>('');

  const syncPrimaryClinic = useCallback((user: User | null) => {
    if (!user || user.clinicMemberships.length === 0) {
      setActiveClinicId('');
      return;
    }
    const primary =
      user.clinicMemberships.find((m) => m.isPrimary) || user.clinicMemberships[0];
    setActiveClinicId(primary.clinicId);
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      setIsLoading(true);
      try {
        const nextSession = await authApi.login(credentials);
        setSession(nextSession);
        syncPrimaryClinic(nextSession.user);
        return nextSession;
      } finally {
        setIsLoading(false);
      }
    },
    [syncPrimaryClinic]
  );

  const demoLogin = useCallback(
    async (role: UserRole) => {
      setIsLoading(true);
      try {
        const nextSession = await authApi.demoSignIn(role);
        setSession(nextSession);
        syncPrimaryClinic(nextSession.user);
        return nextSession;
      } finally {
        setIsLoading(false);
      }
    },
    [syncPrimaryClinic]
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await authApi.logout();
      setSession(null);
      setActiveClinicId('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateCurrentUser = useCallback((patch: Partial<User>) => {
    setSession((prev) =>
      prev
        ? {
            ...prev,
            user: { ...prev.user, ...patch },
          }
        : null
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    authApi
      .getSession()
      .then((restored) => {
        if (cancelled) return;
        setSession(restored);
        syncPrimaryClinic(restored?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setSession(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [syncPrimaryClinic]);

  useEffect(() => {
    if (!session) return;
    const expiryTime = new Date(session.expiresAt).getTime();
    const delay = expiryTime - Date.now();
    if (delay <= 0) {
      setSession(null);
      return;
    }
    const timer = setTimeout(() => {
      setSession(null);
    }, Math.min(delay, 2147483647));
    return () => clearTimeout(timer);
  }, [session]);

  const user = session?.user ?? null;
  const activeClinic =
    user?.clinicMemberships.find((m) => m.clinicId === activeClinicId) ??
    user?.clinicMemberships[0] ??
    null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        activeClinicId: activeClinic?.clinicId ?? activeClinicId,
        activeClinic,
        setActiveClinicId,
        login,
        demoLogin,
        logout,
        updateCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
