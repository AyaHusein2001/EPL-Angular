import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Home',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'matches',
    loadChildren: () => import('./features/matches/matches.routes').then((m) => m.MATCHES_ROUTES),
  },
  {
    path: 'stadiums',
    loadChildren: () =>
      import('./features/stadiums/stadiums.routes').then((m) => m.STADIUMS_ROUTES),
  },
  {
    path: 'reservations',
    loadChildren: () =>
      import('./features/reservations/reservations.routes').then((m) => m.RESERVATIONS_ROUTES),
  },
  {
    path: 'profile',
    loadChildren: () => import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
