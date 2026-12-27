import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: '', title: 'Users', loadComponent: () => import('./users').then((m) => m.Users) },
];
