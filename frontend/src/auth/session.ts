import type { Session } from '../lib/types';

const STORAGE_KEY = 'session';

/** Reads the `exp` claim (seconds) without verifying; the server does the verifying. */
function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

/**
 * The stored session, or null. A token that is unreadable or already expired
 * is discarded here so the app never starts "signed in" with a dead token.
 */
export function loadSession(): Session | null {
  let session: Session;
  try {
    session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session;
  } catch {
    return null;
  }
  if (!session?.token || !session.user) return null;

  const exp = tokenExpiry(session.token);
  if (exp === null || exp * 1000 <= Date.now()) {
    clearSession();
    return null;
  }
  return session;
}

/** The stored token as-is (even if expired), so the server can say why it is rejected. */
export function storedToken(): string | null {
  try {
    return (
      (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null)?.token ?? null
    );
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}
