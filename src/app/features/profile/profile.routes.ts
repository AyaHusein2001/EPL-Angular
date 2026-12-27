import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '@core/guards/unsaved-changes';

export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    title: 'Profile',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./profile').then((m) => m.Profile),
  },
];
