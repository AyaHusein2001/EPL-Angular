import { Role } from '@shared/models/user.model';

const LANDING_URLS: Record<Role, string> = {
  administrator: '/admin',
  manager: '/matches',
  fan: '/matches',
};

/** Where to go after login: the page the user wanted, or their role's landing page. */
export function entryUrl(role: Role, returnUrl: string | null): string {
  return returnUrl !== null && isInsideApp(returnUrl) ? returnUrl : LANDING_URLS[role];
}

/** Return URLs come from the address bar, so a crafted link must not lead to another site. */
function isInsideApp(url: string): boolean {
  if (!url.startsWith('/') || !URL.canParse(url, location.origin)) return false;
  // Parsing catches disguises such as "//evil.test" and "/\evil.test".
  const { origin, pathname } = new URL(url, location.origin);
  return origin === location.origin && !pathname.startsWith('//');
}
