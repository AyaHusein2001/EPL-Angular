import { Role } from '@shared/models/user.model';

/** A token with the given claims, shaped like a JWT. The signature is not real. */
export function fakeToken(claims: object): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

/** Puts a valid session in the browser, or none for a guest. Call before `Auth` is created. */
export function signInAs(role: Role | 'guest'): void {
  localStorage.clear();
  if (role === 'guest') return;
  const token = fakeToken({ sub: '1', role, exp: Math.floor(Date.now() / 1000) + 3600 });
  const user = { id: 1, username: role, firstName: 'Test', lastName: 'User', role };
  localStorage.setItem('epl.session', JSON.stringify({ token, user }));
}
