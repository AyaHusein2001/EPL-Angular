import { Routes } from '@angular/router';

export const STADIUMS_ROUTES: Routes = [
  {
    path: '',
    title: 'Stadiums',
    loadComponent: () => import('./stadiums').then((m) => m.Stadiums),
  },
];
