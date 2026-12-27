import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { API_URL } from '@core/config/api-url';
import { User } from '@shared/models/user.model';
import { fakeToken } from '../../../testing/session';
import { Auth } from './auth';

const FAN: User = {
  id: 3,
  username: 'fan1',
  firstName: 'Salma',
  lastName: 'Adel',
  birthDate: '1999-06-04',
  gender: 'female',
  city: 'Alexandria',
  email: 'fan1@example.com',
  role: 'fan',
  status: 'approved',
};
const HOUR = 3600;

function fanToken(secondsLeft = HOUR): string {
  return fakeToken({ sub: '3', role: 'fan', exp: Math.floor(Date.now() / 1000) + secondsLeft });
}

describe('Auth', () => {
  /** Starts the app's services from scratch, as a page refresh does. */
  function start(): Auth {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: 'http://api.test' },
      ],
    });
    return TestBed.inject(Auth);
  }

  function logIn(auth: Auth, token = fanToken()): void {
    auth.login('fan1', 'secret').subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne('http://api.test/auth/login')
      .flush({ token, user: FAN });
  }

  function expectLoggedOut(auth: Auth): void {
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.user()).toBeNull();
    expect(auth.role()).toBeNull();
    expect(auth.token()).toBeNull();
    expect(localStorage.length).toBe(0);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('should start logged out', () => {
    expectLoggedOut(start());
  });

  it('should post the credentials to the API', () => {
    start().login('fan1', 'secret').subscribe();
    const { request } = TestBed.inject(HttpTestingController).expectOne(
      'http://api.test/auth/login',
    );
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({ username: 'fan1', password: 'secret' });
  });

  it('should expose user, role, token and logged-in state after login', () => {
    const auth = start();
    const token = fanToken();
    logIn(auth, token);
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.username).toBe('fan1');
    expect(auth.role()).toBe('fan');
    expect(auth.token()).toBe(token);
  });

  it('should stay logged out and pass the error on when login fails', () => {
    const auth = start();
    let status = 0;
    auth.login('fan1', 'wrong').subscribe({ error: (error) => (status = error.status) });
    TestBed.inject(HttpTestingController)
      .expectOne('http://api.test/auth/login')
      .flush({ message: 'Wrong' }, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expectLoggedOut(auth);
  });

  it('should keep the session after a refresh', () => {
    logIn(start());
    const auth = start();
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.firstName).toBe('Salma');
  });

  it('should show and keep a changed name, but only for the same user', () => {
    const auth = start();
    logIn(auth);
    const token = auth.token();
    const photo = 'data:image/png;base64,AAAA';
    auth.updateUser({ ...FAN, firstName: 'Sara', photo });
    auth.updateUser({ ...FAN, id: FAN.id + 1, firstName: 'Other' });
    expect(auth.user()?.firstName).toBe('Sara');
    expect(auth.token()).toBe(token);
    const restored = start().user();
    expect(restored?.firstName).toBe('Sara');
    expect(restored?.photo).toBe(photo);
  });

  it('should not store personal details it does not need', () => {
    logIn(start());
    const stored = JSON.stringify({ ...localStorage });
    expect(stored).not.toContain(FAN.email);
    expect(stored).not.toContain(FAN.birthDate);
  });

  it('should clear the session and go home on logout', async () => {
    const auth = start();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/profile');
    logIn(auth);
    auth.logout();
    await vi.waitFor(() => expect(router.url).toBe('/'));
    expectLoggedOut(auth);
  });

  describe('requireLogin', () => {
    it('should end the session and open login with the current page as return URL', async () => {
      const auth = start();
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/matches?team=1');
      logIn(auth);
      auth.requireLogin();
      await vi.waitFor(() =>
        expect(router.parseUrl(router.url).queryParams).toEqual({ returnUrl: '/matches?team=1' }),
      );
      expect(router.url).toMatch(/^\/auth\/login\?/);
      expectLoggedOut(auth);
    });

    it('should not make the login page its own return URL', async () => {
      const auth = start();
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/auth/login?returnUrl=%2Fprofile');
      auth.requireLogin();
      await new Promise((resolve) => setTimeout(resolve));
      expect(router.parseUrl(router.url).queryParams).toEqual({ returnUrl: '/profile' });
    });
  });

  describe('at startup', () => {
    const user = { id: 3, username: 'fan1', firstName: 'Salma', lastName: 'Adel', role: 'fan' };

    it.each([
      ['an expired token', { token: fanToken(-1), user }],
      ['a token without expiry', { token: fakeToken({ sub: '3', role: 'fan' }), user }],
      ['a token that is not a JWT', { token: 'rubbish', user }],
      ['a token with an unreadable payload', { token: 'a.%%%.c', user }],
      ['a missing token', { user }],
      ['a missing user', { token: fanToken() }],
      ['a role changed by hand', { token: fanToken(), user: { ...user, role: 'administrator' } }],
      ["another user's token", { token: fanToken(), user: { ...user, id: 4 } }],
      ['null', null],
    ])('should clear %s', (_name, stored) => {
      localStorage.setItem('epl.session', JSON.stringify(stored));
      expectLoggedOut(start());
    });

    it('should clear text that is not JSON', () => {
      localStorage.setItem('epl.session', '{oops');
      expectLoggedOut(start());
    });
  });
});
