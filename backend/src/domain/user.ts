export type Role = 'USER' | 'ADMIN';

/** A user as stored, including the credential hash. Never sent to clients. */
export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

/** The safe subset of a user that the API returns. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export function toPublicUser({ id, name, email, role }: UserRecord): PublicUser {
  return { id, name, email, role };
}
