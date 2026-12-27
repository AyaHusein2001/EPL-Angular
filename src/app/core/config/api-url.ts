import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';

/** Base URL of the API, without a trailing slash. Inject this instead of importing the environment. */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});

/** Whether a request goes to our API. Compares parsed URLs, so look-alike hosts do not match. */
export function isApiRequest(url: string, apiUrl: string): boolean {
  if (!URL.canParse(url, document.baseURI)) return false;
  const target = new URL(url, document.baseURI);
  const api = new URL(apiUrl, document.baseURI);
  const basePath = api.pathname.replace(/\/$/, '');
  return target.origin === api.origin && target.pathname.startsWith(`${basePath}/`);
}
