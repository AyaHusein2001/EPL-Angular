import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Role } from '@shared/models/user.model';
import { signInAs } from '../../../testing/session';
import { authGuard, guestGuard, roleGuard } from './guards';

const routes: Routes = [
  { path: 'member', canActivate: [authGuard], children: [] },
  {
    path: 'staff',
    canActivate: [roleGuard],
    data: { roles: ['manager', 'administrator'] satisfies Role[] },
    children: [],
  },
  { path: 'misconfigured', canActivate: [roleGuard], children: [] },
  {
    path: 'auth',
    canActivateChild: [guestGuard],
    children: [
      { path: 'login', children: [] },
      { path: 'register', children: [] },
    ],
  },
  { path: '**', children: [] },
];

describe('guards', () => {
  const showMessage = vi.fn();

  /** Opens a URL as the given user and returns where they end up. */
  async function open(url: string, as: Role | 'guest'): Promise<string> {
    signInAs(as);
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), { provide: MatSnackBar, useValue: { open: showMessage } }],
    });
    await RouterTestingHarness.create(url);
    return TestBed.inject(Router).url;
  }

  beforeEach(() => showMessage.mockClear());
  afterEach(() => localStorage.clear());

  describe('authGuard', () => {
    it('should send guests to login with the full URL to return to', async () => {
      const url = await open('/member?tab=2', 'guest');
      expect(TestBed.inject(Router).parseUrl(url).queryParams).toEqual({
        returnUrl: '/member?tab=2',
      });
      expect(url).toMatch(/^\/auth\/login\?/);
    });

    it.each<Role>(['fan', 'manager', 'administrator'])('should let a %s in', async (role) => {
      expect(await open('/member', role)).toBe('/member');
    });
  });

  describe('roleGuard', () => {
    it('should send guests to login', async () => {
      expect(await open('/staff', 'guest')).toBe('/auth/login?returnUrl=%2Fstaff');
      expect(showMessage).not.toHaveBeenCalled();
    });

    it.each<Role>(['manager', 'administrator'])('should let a listed %s in', async (role) => {
      expect(await open('/staff', role)).toBe('/staff');
    });

    it('should send other roles to their landing page and say why', async () => {
      expect(await open('/staff', 'fan')).toBe('/matches');
      expect(showMessage).toHaveBeenCalledOnce();
    });

    it('should let nobody in when the route lists no roles', async () => {
      expect(await open('/misconfigured', 'administrator')).toBe('/admin');
    });
  });

  describe('guestGuard', () => {
    it.each(['/auth/login', '/auth/register'])('should let guests open %s', async (url) => {
      expect(await open(url, 'guest')).toBe(url);
    });

    it.each(['/auth/login', '/auth/register'])('should keep users out of %s', async (url) => {
      expect(await open(url, 'administrator')).toBe('/admin');
    });

    it('should send users on to the return URL, but never to another site', async () => {
      expect(await open('/auth/login?returnUrl=%2Fmember', 'fan')).toBe('/member');
      TestBed.resetTestingModule();
      expect(await open('/auth/login?returnUrl=%2F%2Fevil.test', 'fan')).toBe('/matches');
    });
  });
});
