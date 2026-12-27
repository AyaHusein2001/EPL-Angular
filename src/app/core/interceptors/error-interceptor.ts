import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { Auth } from '@core/auth/auth';
import { API_URL, isApiRequest } from '@core/config/api-url';
import { BACKGROUND_REQUEST } from './background-request';

/**
 * Handles the API failures every feature shares: 401, 403, no connection and server errors.
 * The error always continues to the caller, which handles the rest, such as 400, 404 and 409.
 * Must run after `authInterceptor`, so it can see which token was sent.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(Auth);
  const snackBar = inject(MatSnackBar);
  const apiUrl = inject(API_URL);

  if (!isApiRequest(request.url, apiUrl)) return next(request);

  const show = (message: string) =>
    snackBar.open(message, 'Close', { duration: 8000, politeness: 'assertive' });

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      // The login page explains its own 401 (wrong password) and 403 (waiting for approval).
      const isLogin = request.url === `${apiUrl}/auth/login`;

      if (request.context.get(BACKGROUND_REQUEST) && (error.status === 0 || error.status >= 500)) {
        return throwError(() => error);
      }
      if (error.status === 0) {
        show('Cannot reach the server. Check your connection and try again.');
      } else if (error.status >= 500) {
        show('Something went wrong on the server. Please try again later.');
      } else if (error.status === 403 && !isLogin) {
        show(serverMessage(error) ?? 'You do not have permission to do this.');
      } else if (error.status === 401 && !isLogin && sentWith(request, auth.token())) {
        if (auth.isLoggedIn()) show('Your session has ended. Please log in again.');
        auth.requireLogin();
      }
      return throwError(() => error);
    }),
  );
};

/** False for a late reply to an earlier session's request, which must not end the current one. */
function sentWith(request: HttpRequest<unknown>, token: string | null): boolean {
  return request.headers.get('Authorization') === (token && `Bearer ${token}`);
}

function serverMessage(error: HttpErrorResponse): string | undefined {
  const message: unknown = error.error?.message;
  return typeof message === 'string' ? message : undefined;
}
