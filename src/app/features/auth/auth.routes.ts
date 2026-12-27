import { Routes } from '@angular/router';
import { ComingSoon } from '@shared/ui/coming-soon';

export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', title: 'Log in', loadComponent: () => import('./login').then((m) => m.Login) },
  { path: 'register', title: 'Register', component: ComingSoon },
];
