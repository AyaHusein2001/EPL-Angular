import { Routes } from '@angular/router';
import { ComingSoon } from '@shared/ui/coming-soon';

export const RESERVATIONS_ROUTES: Routes = [
  { path: '', title: 'My reservations', component: ComingSoon },
  {
    path: ':id',
    title: 'Your reservation',
    loadComponent: () => import('./confirmation').then((m) => m.Confirmation),
  },
];
