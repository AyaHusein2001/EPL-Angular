import { Routes } from '@angular/router';
import { roleGuard } from '@core/guards/guards';
import { Role } from '@shared/models/user.model';
import { ComingSoon } from '@shared/ui/coming-soon';

export const MATCHES_ROUTES: Routes = [
  { path: '', title: 'Matches', component: ComingSoon },
  {
    path: 'new',
    title: 'Add match',
    canActivate: [roleGuard],
    data: { roles: ['manager'] satisfies Role[] },
    component: ComingSoon,
  },
];
