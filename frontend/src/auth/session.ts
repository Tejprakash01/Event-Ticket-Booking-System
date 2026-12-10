import type { Session } from '../lib/types';

const notImplemented = (): never => {
  throw new Error('not implemented');
};
export const loadSession = (): Session | null => notImplemented();
export const saveSession = (_session: Session): void => notImplemented();
export const clearSession = (): void => notImplemented();
