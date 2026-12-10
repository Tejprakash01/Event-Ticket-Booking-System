import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router';
import { createApiClient, type ApiClient } from '../lib/api';
import { apiBaseUrl } from '../lib/config';
import type { Session, User } from '../lib/types';
import { clearSession, loadSession, saveSession, storedToken } from './session';

export interface Credentials {
  email: string;
  password: string;
}

export interface Registration extends Credentials {
  name: string;
}

interface AuthValue {
  user: User | null;
  api: ApiClient;
  /** One-off message for the login page, e.g. after the session expired. */
  notice: string | null;
  login: (credentials: Credentials) => Promise<void>;
  register: (registration: Registration) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export const SESSION_EXPIRED_NOTICE = 'Your session has expired. Please log in again.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(loadSession);
  const [notice, setNotice] = useState<string | null>(null);

  // One API client for the app's lifetime. It reads the token from storage
  // on every request and announces rejected tokens as an "expired" event,
  // which the effect below turns into a logout.
  const [{ api, events }] = useState(() => {
    const events = new EventTarget();
    const api = createApiClient({
      getToken: storedToken,
      baseUrl: apiBaseUrl(),
      onSessionExpired: () => events.dispatchEvent(new Event('expired')),
    });
    return { api, events };
  });

  const endSession = useCallback(
    (message: string | null) => {
      clearSession();
      setSession(null);
      setNotice(message);
      navigate('/login', { replace: true });
    },
    [navigate],
  );

  useEffect(() => {
    const onExpired = () => endSession(SESSION_EXPIRED_NOTICE);
    events.addEventListener('expired', onExpired);
    return () => events.removeEventListener('expired', onExpired);
  }, [events, endSession]);

  const start = useCallback((next: Session) => {
    saveSession(next);
    setNotice(null);
    setSession(next);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      api,
      notice,
      login: async (credentials) => start(await api.post<Session>('/api/auth/login', credentials)),
      register: async (registration) =>
        start(await api.post<Session>('/api/auth/register', registration)),
      logout: () => endSession(null),
    }),
    [session, api, notice, start, endSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
