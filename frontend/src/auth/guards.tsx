import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext';

interface FromState {
  from?: string;
}

/** Only signed-in users; others go to login and come back afterwards. */
export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from } satisfies FromState} />;
  }
  return <Outlet />;
}

/** Only admins; anyone else is sent to the events dashboard. */
export function RequireAdmin() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <Outlet /> : <Navigate to="/" replace />;
}

/** Login and register pages; signed-in users continue to where they were headed. */
export function GuestOnly() {
  const { user } = useAuth();
  const location = useLocation();
  if (user) {
    const from = (location.state as FromState | null)?.from ?? '/';
    return <Navigate to={from} replace />;
  }
  return <Outlet />;
}
