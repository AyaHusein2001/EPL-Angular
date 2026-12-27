export interface NavLink {
  label: string;
  path: string;
}

/** Main navigation. EPL-11 will show each role only the links it can use. */
export const NAV_LINKS: readonly NavLink[] = [
  { label: 'Matches', path: '/matches' },
  { label: 'Stadiums', path: '/stadiums' },
  { label: 'My reservations', path: '/reservations' },
  { label: 'Profile', path: '/profile' },
  { label: 'Users', path: '/admin' },
];
