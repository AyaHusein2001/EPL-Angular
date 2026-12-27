import { Role, User } from '@shared/models/user.model';

/** The few user fields kept in the browser. The rest stays on the server. */
export type SessionUser = Pick<
  User,
  'id' | 'username' | 'firstName' | 'lastName' | 'role' | 'photo'
>;

export interface Session {
  token: string;
  user: SessionUser;
}

const STORAGE_KEY = 'epl.session';
const ROLES: readonly unknown[] = ['administrator', 'manager', 'fan'] satisfies Role[];

/*
 * The token is in localStorage for simplicity, so any script injected into the page could read it.
 * Nothing here is proof of identity: it only drives the UI, and the server checks every request.
 */

export function saveSession({ token, user }: { token: string; user: User }): Session {
  const { id, username, firstName, lastName, role, photo } = user;
  const session = {
    token,
    user: { id, username, firstName, lastName, role, ...(photo && { photo }) },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/** Returns the saved session, or removes it and returns null if it is expired or malformed. */
export function restoreSession(): Session | null {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return null;
  try {
    const session: unknown = JSON.parse(saved);
    if (isUsable(session)) return session;
  } catch {
    // Not valid JSON, or the token could not be decoded: treated as malformed below.
  }
  clearSession();
  return null;
}

function isUsable(value: unknown): value is Session {
  const { token, user } = value as Session;
  const claims = decodeClaims(token);
  return (
    typeof claims.exp === 'number' &&
    claims.exp * 1000 > Date.now() &&
    ROLES.includes(user.role) &&
    claims.role === user.role &&
    claims.sub === String(user.id)
  );
}

/** Reads a JWT's payload without checking its signature, which only the server can do. */
function decodeClaims(token: string): { sub?: unknown; role?: unknown; exp?: unknown } {
  const payload = token.split('.')[1];
  return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
}
