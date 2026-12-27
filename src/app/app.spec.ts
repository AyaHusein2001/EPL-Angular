import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_URL } from '@core/config/api-url';
import { NAV_LINKS } from '@core/layout/nav-links';
import { Role } from '@shared/models/user.model';
import { signInAs } from '../testing/session';
import { App } from './app';
import { appConfig } from './app.config';
import { routes } from './app.routes';

afterEach(() => localStorage.clear());

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
  });

  it('should show the page between the header and the footer', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    const page: HTMLElement = fixture.nativeElement;
    // The home page is still waiting for its matches, so the app does not become stable here.
    await vi.waitFor(() =>
      expect(page.querySelector('main h1')?.textContent).toContain('Egyptian Premier League'),
    );
    await vi.waitFor(() => expect(page.querySelector('header')).toBeTruthy());
    expect(page.querySelector('footer')).toBeTruthy();
  });

  it.each(['/auth/login', '/auth/register'])(
    'should show %s alone, and the header again after leaving it',
    async (url) => {
      const fixture = TestBed.createComponent(App);
      const page: HTMLElement = fixture.nativeElement;
      const router = TestBed.inject(Router);
      await router.navigateByUrl(url);
      await vi.waitFor(() => expect(page.querySelector('main a[href="/"]')).toBeTruthy());
      expect(page.querySelector('main h1')).toBeTruthy();
      expect(page.querySelector('app-header')).toBeNull();
      expect(page.querySelector('app-footer')).toBeNull();

      await router.navigateByUrl('/');
      await vi.waitFor(() => expect(page.querySelector('app-header')).toBeTruthy());
      expect(page.querySelector('app-footer')).toBeTruthy();
    },
  );
});

describe('app configuration', () => {
  it('should run the interceptors: a 401 opens login with a return URL', async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    await RouterTestingHarness.create('/matches');
    const url = `${TestBed.inject(API_URL)}/reservations`;
    TestBed.inject(HttpClient)
      .get(url)
      .subscribe({ error: () => undefined });
    TestBed.inject(HttpTestingController)
      .expectOne(url)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    const router = TestBed.inject(Router);
    await vi.waitFor(() => expect(router.url).toBe('/auth/login?returnUrl=%2Fmatches'));
  });
});

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
  });

  it.each<[string, string, Role | 'guest']>([
    ['/', 'Home', 'guest'],
    ['/auth', 'Log in', 'guest'],
    ['/auth/login', 'Log in', 'guest'],
    ['/auth/register', 'Register', 'guest'],
    ['/matches', 'Matches', 'guest'],
    ['/matches/new', 'Add match', 'manager'],
    ['/matches/1', 'Match details', 'guest'],
    ['/matches/1/edit', 'Edit match', 'manager'],
    ['/matches/1/reserve', 'Reserve seats', 'fan'],
    ['/matches/1/payment', 'Payment', 'fan'],
    ['/stadiums', 'Stadiums', 'manager'],
    ['/reservations', 'My reservations', 'fan'],
    ['/reservations/1', 'Your reservation', 'fan'],
    ['/profile', 'Profile', 'fan'],
    ['/admin', 'Users', 'administrator'],
    ['/admin/approvals', 'Waiting for approval', 'administrator'],
    ['/nope', 'Page not found', 'guest'],
    ['/matches/no/such/page', 'Page not found', 'guest'],
  ])('should give %s the title "%s"', async (url, title, role) => {
    signInAs(role);
    await RouterTestingHarness.create(url);
    expect(TestBed.inject(Title).getTitle()).toBe(`${title} | Egyptian Premier League`);
  });

  it.each<[Role | 'guest', string[]]>([
    ['guest', ['/', '/matches', '/matches/1', '/auth/login', '/auth/register']],
    [
      'fan',
      [
        '/',
        '/matches',
        '/matches/1',
        '/matches/1/reserve',
        '/matches/1/payment',
        '/reservations',
        '/reservations/1',
        '/profile',
      ],
    ],
    [
      'manager',
      ['/', '/matches', '/matches/new', '/matches/1', '/matches/1/edit', '/stadiums', '/profile'],
    ],
    ['administrator', ['/', '/matches', '/matches/1', '/admin', '/profile']],
  ])('should let a %s open only %j', async (role, allowed) => {
    signInAs(role);
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    const opened: string[] = [];
    for (const url of [
      '/',
      '/matches',
      '/matches/new',
      '/matches/1',
      '/matches/1/edit',
      '/matches/1/reserve',
      '/matches/1/payment',
      '/stadiums',
      '/reservations',
      '/reservations/1',
      '/admin',
      '/auth/login',
      '/auth/register',
      '/profile',
    ]) {
      await harness.navigateByUrl(url);
      if (router.url === url) opened.push(url);
    }
    expect(opened.sort()).toEqual([...allowed].sort());
  });

  it('should show the not-found page for an unknown URL and keep the URL', async () => {
    const harness = await RouterTestingHarness.create('/nope');
    expect(harness.routeNativeElement?.textContent).toContain('Page not found');
    expect(TestBed.inject(Router).url).toBe('/nope');
  });

  it.each<Role | 'guest'>(['guest', 'fan', 'manager', 'administrator'])(
    'should only offer a %s links they can open',
    async (role) => {
      signInAs(role);
      const harness = await RouterTestingHarness.create();
      for (const { path } of NAV_LINKS.filter(({ audience }) => audience.includes(role))) {
        await harness.navigateByUrl(path);
        expect(TestBed.inject(Router).url).toBe(path);
      }
    },
  );

  it('should lazy load every route', () => {
    const isLazy = (route: Route) => !!(route.loadChildren ?? route.loadComponent);
    expect(routes.filter((route) => !isLazy(route))).toEqual([]);
  });
});
