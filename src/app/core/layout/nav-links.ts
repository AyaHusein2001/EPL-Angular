import { Role } from '@shared/models/user.model';
import { IconName } from '@shared/ui/icon';

export interface NavLink {
  label: string;
  icon: IconName;
  path: string;
  /** Who sees the link. Keep this in step with the guards in the routes. */
  audience: readonly (Role | 'guest')[];
  /** Marks the link as current only on this page, not on the pages below it. */
  exact?: boolean;
}

export const NAV_LINKS: readonly NavLink[] = [
  {
    label: 'Matches',
    icon: 'ball',
    path: '/matches',
    audience: ['guest', 'fan', 'manager', 'administrator'],
    exact: true,
  },
  { label: 'Add match', icon: 'add', path: '/matches/new', audience: ['manager'] },
  { label: 'Stadiums', icon: 'stadium', path: '/stadiums', audience: ['manager'] },
  { label: 'My reservations', icon: 'ticket', path: '/reservations', audience: ['fan'] },
  { label: 'Profile', icon: 'person', path: '/profile', audience: ['fan'] },
  { label: 'Users', icon: 'people', path: '/admin', audience: ['administrator'], exact: true },
  { label: 'Approvals', icon: 'register', path: '/admin/approvals', audience: ['administrator'] },
];
