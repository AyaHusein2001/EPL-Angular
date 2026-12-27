import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Auth } from '@core/auth/auth';
import { API_URL } from '@core/config/api-url';
import { authInterceptor } from './auth-interceptor';
import { BACKGROUND_REQUEST } from './background-request';
import { errorInterceptor } from './error-interceptor';

const API = 'http://api.test';

describe('HTTP interceptors', () => {
  const token = signal<string | null>(null);
  const requireLogin = vi.fn(() => token.set(null));
  const showMessage = vi.fn();
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    token.set('abc');
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
        { provide: Auth, useValue: { token, isLoggedIn: () => token() !== null, requireLogin } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  /** Sends a request, answers it with an error, and returns the status the caller receives. */
  function fail(url: string, status: number, body: object | null = null): number | undefined {
    let received: number | undefined;
    http.get(url).subscribe({ error: (error) => (received = error.status) });
    const call = backend.expectOne(url);
    if (status === 0) call.error(new ProgressEvent('error'));
    else call.flush(body, { status, statusText: 'Error' });
    return received;
  }

  it.each([0, 500, 503])('should stay silent when a background request fails with %i', (status) => {
    const url = `${API}/matches/1/seats`;
    const failed = vi.fn();
    const context = new HttpContext().set(BACKGROUND_REQUEST, true);
    http.get(url, { context }).subscribe({ error: failed });
    const call = backend.expectOne(url);
    if (status === 0) call.error(new ProgressEvent('error'));
    else call.flush(null, { status, statusText: 'Error' });
    expect(failed).toHaveBeenCalledOnce();
    expect(showMessage).not.toHaveBeenCalled();
  });

  it('should still end the session when a background request gets a 401', () => {
    const url = `${API}/matches/1/seats`;
    const context = new HttpContext().set(BACKGROUND_REQUEST, true);
    http.get(url, { context }).subscribe({ error: () => undefined });
    backend.expectOne(url).flush(null, { status: 401, statusText: 'Error' });
    expect(requireLogin).toHaveBeenCalledOnce();
  });

  describe('token', () => {
    function sentHeader(url: string): string | null {
      http.get(url).subscribe();
      const call = backend.expectOne(url);
      call.flush({});
      return call.request.headers.get('Authorization');
    }

    it('should be sent to the API', () => {
      expect(sentHeader(`${API}/reservations`)).toBe('Bearer abc');
    });

    it('should not be sent anywhere else', () => {
      expect(sentHeader('https://elsewhere.test/data')).toBeNull();
      expect(sentHeader(`${API}.evil.test/data`)).toBeNull();
    });

    it('should not be sent when logged out', () => {
      token.set(null);
      expect(sentHeader(`${API}/matches`)).toBeNull();
    });
  });

  describe('401', () => {
    it('should require a new login on a protected call', () => {
      expect(fail(`${API}/reservations`, 401)).toBe(401);
      expect(requireLogin).toHaveBeenCalledOnce();
      expect(showMessage.mock.calls[0][0]).toContain('session has ended');
    });

    it('should send a guest to login without saying a session ended', () => {
      token.set(null);
      fail(`${API}/reservations`, 401);
      expect(requireLogin).toHaveBeenCalledOnce();
      expect(showMessage).not.toHaveBeenCalled();
    });

    it('should leave a failed login to the login page', () => {
      token.set(null);
      expect(fail(`${API}/auth/login`, 401)).toBe(401);
      expect(fail(`${API}/auth/login`, 403)).toBe(403);
      expect(requireLogin).not.toHaveBeenCalled();
      expect(showMessage).not.toHaveBeenCalled();
    });

    it('should act once when several calls fail together', () => {
      http.get(`${API}/a`).subscribe({ error: () => undefined });
      http.get(`${API}/b`).subscribe({ error: () => undefined });
      for (const path of ['a', 'b']) {
        backend.expectOne(`${API}/${path}`).flush(null, { status: 401, statusText: 'Error' });
      }
      expect(requireLogin).toHaveBeenCalledOnce();
      expect(showMessage).toHaveBeenCalledOnce();
    });

    it('should not end a newer session because of an old request', () => {
      http.get(`${API}/slow`).subscribe({ error: () => undefined });
      token.set('newer');
      backend.expectOne(`${API}/slow`).flush(null, { status: 401, statusText: 'Error' });
      expect(requireLogin).not.toHaveBeenCalled();
    });

    it('should ignore other servers', () => {
      fail('https://elsewhere.test/data', 401);
      expect(requireLogin).not.toHaveBeenCalled();
    });
  });

  describe('messages', () => {
    it.each([
      [0, null, 'Cannot reach the server'],
      [500, { message: 'stack trace' }, 'Something went wrong'],
      [503, null, 'Something went wrong'],
      [403, { message: 'Managers only.' }, 'Managers only.'],
      [403, null, 'do not have permission'],
    ])('should explain status %i', (status, body, text) => {
      expect(fail(`${API}/matches`, status, body)).toBe(status);
      expect(showMessage.mock.calls[0][0]).toContain(text);
      expect(requireLogin).not.toHaveBeenCalled();
    });

    it.each([400, 404, 409])('should leave %i to the caller', (status) => {
      const body = { seats: ['A1'] };
      let received: unknown;
      http.get(`${API}/x`).subscribe({ error: (error) => (received = error.error) });
      backend.expectOne(`${API}/x`).flush(body, { status, statusText: 'Error' });
      expect(received).toEqual(body);
      expect(showMessage).not.toHaveBeenCalled();
    });
  });
});
