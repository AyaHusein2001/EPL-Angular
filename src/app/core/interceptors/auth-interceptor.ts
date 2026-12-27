import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Auth } from '@core/auth/auth';
import { API_URL, isApiRequest } from '@core/config/api-url';

/** Adds the token to requests for our API, and to nothing else. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(Auth).token();
  if (!token || !isApiRequest(request.url, inject(API_URL))) return next(request);
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
