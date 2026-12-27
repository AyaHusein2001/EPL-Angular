import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_URL } from '@core/config/api-url';
import { App } from './app';
import { appConfig } from './app.config';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
  });

  it('should show the page between the header and the footer', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('header')).toBeTruthy();
    expect(page.querySelector('main h1')?.textContent).toContain('Egyptian Premier League');
    expect(page.querySelector('footer')).toBeTruthy();
  });
});

describe('app configuration', () => {
  it('should run the interceptors: a 401 opens login with a return URL', async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    await RouterTestingHarness.create('/profile');
    const url = `${TestBed.inject(API_URL)}/reservations`;
    TestBed.inject(HttpClient)
      .get(url)
      .subscribe({ error: () => undefined });
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    const router = TestBed.inject(Router);
    await vi.waitFor(() => expect(router.url).toBe('/auth/login?returnUrl=%2Fprofile'));
  });
});

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
  });

  it.each([
    ['/', 'Home'],
    ['/auth/login', 'Log in'],
    ['/auth/register', 'Register'],
    ['/matches', 'Matches'],
    ['/stadiums', 'Stadiums'],
    ['/reservations', 'My reservations'],
    ['/profile', 'Profile'],
    ['/admin', 'Users'],
    ['/nope', 'Page not found'],
    ['/auth', 'Log in'],
    ['/matches/no/such/page', 'Page not found'],
  ])('should give %s the title "%s"', async (url, title) => {
    await RouterTestingHarness.create(url);
    expect(TestBed.inject(Title).getTitle()).toBe(`${title} | Egyptian Premier League`);
  });

  it('should show the not-found page for an unknown URL and keep the URL', async () => {
    const harness = await RouterTestingHarness.create('/nope');
    expect(harness.routeNativeElement?.textContent).toContain('Page not found');
    expect(TestBed.inject(Router).url).toBe('/nope');
  });

  it('should lazy load every route', () => {
    const isLazy = (route: Route) => !!(route.loadChildren ?? route.loadComponent);
    expect(routes.filter((route) => !isLazy(route))).toEqual([]);
  });
});
