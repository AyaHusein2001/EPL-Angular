import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Auth, LOGIN_URL } from '@core/auth/auth';
import { entryUrl } from '@core/auth/entry-url';
import { Role } from '@shared/models/user.model';

/*
 * Guards only decide what the UI shows. The API checks every request itself.
 */

/** For any signed-in user. Guests go to login, and can come back afterwards. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(Auth).isLoggedIn() || loginPage(state.url);

/** For guests only, such as login and register. */
export const guestGuard: CanActivateFn = (route) => {
  const role = inject(Auth).role();
  if (!role) return true;
  return inject(Router).parseUrl(entryUrl(role, route.queryParamMap.get('returnUrl')));
};

/**
 * For the roles in the route's data: `data: { roles: ['fan'] satisfies Role[] }`.
 * Includes the login check, so it does not need `authGuard`. Without roles, nobody gets in.
 */
export const roleGuard: CanActivateFn = (route, state) => {
  const role = inject(Auth).role();
  if (!role) return loginPage(state.url);

  const allowed: Role[] = route.data['roles'] ?? [];
  if (allowed.includes(role)) return true;

  inject(MatSnackBar).open('Your account cannot open that page.', 'Close', { duration: 8000 });
  return inject(Router).parseUrl(entryUrl(role, null));
};

function loginPage(returnUrl: string): UrlTree {
  return inject(Router).createUrlTree([LOGIN_URL], { queryParams: { returnUrl } });
}
