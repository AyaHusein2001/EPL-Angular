import { Routes } from '@angular/router';
import { roleGuard } from '@core/guards/guards';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes';
import { Role } from '@shared/models/user.model';

export const MATCHES_ROUTES: Routes = [
  {
    path: '',
    title: 'Matches',
    loadComponent: () => import('./match-list').then((m) => m.MatchList),
  },
  {
    path: 'new',
    title: 'Add match',
    canActivate: [roleGuard],
    data: { roles: ['manager'] satisfies Role[] },
    loadComponent: () => import('./new-match').then((m) => m.NewMatch),
  },
  {
    path: ':id',
    title: 'Match details',
    loadComponent: () => import('./match-page').then((m) => m.MatchPage),
    children: [
      {
        // A dialog over the match page.
        path: 'reserve',
        title: 'Reserve seats',
        canActivate: [roleGuard],
        data: { roles: ['fan'] satisfies Role[] },
        loadComponent: () => import('./reserve-dialog').then((m) => m.ReserveDialog),
      },
    ],
  },
  {
    path: ':id/edit',
    title: 'Edit match',
    canActivate: [roleGuard],
    data: { roles: ['manager'] satisfies Role[] },
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./edit-match').then((m) => m.EditMatch),
  },
  {
    // Receives the chosen seats as `?seats=B7,B8`.
    path: ':id/payment',
    title: 'Payment',
    canActivate: [roleGuard],
    data: { roles: ['fan'] satisfies Role[] },
    loadComponent: () => import('./payment').then((m) => m.Payment),
  },
];
