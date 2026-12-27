import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: '', title: 'Users', loadComponent: () => import('./users').then((m) => m.Users) },
  {
    path: 'approvals',
    title: 'Waiting for approval',
    data: { pendingOnly: true },
    loadComponent: () => import('./users').then((m) => m.Users),
  },
];
