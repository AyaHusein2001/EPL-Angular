import { Role } from '@shared/models/user.model';

export interface NavLink {
  label: string;
  path: string;
  /** Who sees the link. Keep this in step with the guards in the routes. */
  audience: readonly (Role | 'guest')[];
  /** Marks the link as current only on this page, not on the pages below it. */
  exact?: boolean;
}

export const NAV_LINKS: readonly NavLink[] = [
  {
    label: 'Matches',
    path: '/matches',
    audience: ['guest', 'fan', 'manager', 'administrator'],
    exact: true,
  },
  { label: 'Add match', path: '/matches/new', audience: ['manager'] },
  { label: 'Stadiums', path: '/stadiums', audience: ['manager'] },
  { label: 'My reservations', path: '/reservations', audience: ['fan'] },
  { label: 'Profile', path: '/profile', audience: ['fan'] },
  { label: 'Users', path: '/admin', audience: ['administrator'] },
];
