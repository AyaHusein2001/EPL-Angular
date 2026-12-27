import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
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
