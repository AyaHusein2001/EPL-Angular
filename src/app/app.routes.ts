import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from '@core/guards/guards';
import { Role } from '@shared/models/user.model';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Home',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'auth',
    canActivateChild: [guestGuard],
    // Fills the window, without the header, panel and footer (see App).
    data: { standalone: true },
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'matches',
    loadChildren: () => import('./features/matches/matches.routes').then((m) => m.MATCHES_ROUTES),
  },
  {
    path: 'stadiums',
    canActivate: [roleGuard],
    data: { roles: ['manager'] satisfies Role[] },
    loadChildren: () =>
      import('./features/stadiums/stadiums.routes').then((m) => m.STADIUMS_ROUTES),
  },
  {
    path: 'reservations',
    canActivate: [roleGuard],
    data: { roles: ['fan'] satisfies Role[] },
    loadChildren: () =>
      import('./features/reservations/reservations.routes').then((m) => m.RESERVATIONS_ROUTES),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadChildren: () => import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  {
    path: 'admin',
    canActivate: [roleGuard],
    data: { roles: ['administrator'] satisfies Role[] },
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
