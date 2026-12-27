import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Egyptian Premier League',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
];
