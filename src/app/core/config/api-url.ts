import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';

/** Base URL of the API, without a trailing slash. Inject this instead of importing the environment. */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
