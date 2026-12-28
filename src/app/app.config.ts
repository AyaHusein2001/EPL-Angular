import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
} from '@angular/router';
import { Auth } from '@core/auth/auth';
import { authInterceptor } from '@core/interceptors/auth-interceptor';
import { errorInterceptor } from '@core/interceptors/error-interceptor';
import { PageTitle } from '@core/layout/page-title';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideAppInitializer(() => {
      // Restores the saved session, or clears it if it has expired.
      inject(Auth);
    }),
    provideRouter(
      routes,
      // Lets a page read the `:id` of its URL as an `input()`.
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withRouterConfig({
        // Keeps the browser history right when a guard stops the back button.
        canceledNavigationResolution: 'computed',
        // Lets a dialog's route read the id of the page it is on.
        paramsInheritanceStrategy: 'always',
      }),
    ),
    { provide: TitleStrategy, useExisting: PageTitle },
  ],
};
