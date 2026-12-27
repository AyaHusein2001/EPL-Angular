import { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', title: 'Log in', loadComponent: () => import('./login').then((m) => m.Login) },
  {
    path: 'register',
    title: 'Register',
    loadComponent: () => import('./register').then((m) => m.Register),
  },
];
