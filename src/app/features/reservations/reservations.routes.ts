import { Routes } from '@angular/router';

export const RESERVATIONS_ROUTES: Routes = [
  {
    path: '',
    title: 'My reservations',
    loadComponent: () => import('./my-reservations').then((m) => m.MyReservations),
  },
  {
    path: ':id',
    title: 'Your reservation',
    loadComponent: () => import('./confirmation').then((m) => m.Confirmation),
  },
];
