import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { api, refreshSession, setAccessToken, setSessionLostHandler } from '../lib/api';
import type { Admin, Role } from '../lib/types';
import { FullPageSpinner } from '../components/ui';

interface AuthValue {
  status: 'loading' | 'signedOut' | 'signedIn';
  admin: Admin | null;
  /** Stores the session returned by login, setup or change-password. */
  acceptSession: (session: { accessToken: string; admin: Admin }) => void;
  updateAdmin: (admin: Admin) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthValue['status']>('loading');
  const [admin, setAdmin] = useState<Admin | null>(null);

  const clear = useCallback(() => {
    setAccessToken(null);
    setAdmin(null);
    setStatus('signedOut');
  }, []);

  // On load, try to resume the session from the refresh cookie.
  useEffect(() => {
    setSessionLostHandler(clear);
    refreshSession().then((resumed) => {
      if (resumed) {
        setAdmin(resumed);
        setStatus('signedIn');
      } else {
        setStatus('signedOut');
      }
    });
  }, [clear]);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      admin,
      acceptSession: (session) => {
        setAccessToken(session.accessToken);
        setAdmin(session.admin);
        setStatus('signedIn');
      },
      updateAdmin: setAdmin,
      logout: async () => {
        try {
          await api('/admin/auth/logout', { method: 'POST', auth: false });
        } finally {
          clear();
        }
      },
    }),
    [status, admin, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** Wraps every portal route: unauthenticated visitors go to the sign-in page. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedOut') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function RequireRole({ role }: { role: Role }) {
  const { admin } = useAuth();
  return admin?.role === role ? <Outlet /> : <Navigate to="/" replace />;
}

/** Sign-in pages redirect to the portal once a session exists. */
export function GuestOnly() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'signedIn') return <Navigate to={(location.state as { from?: string } | null)?.from || '/'} replace />;
  return <Outlet />;
}
