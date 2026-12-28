import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { API_URL } from '@core/config/api-url';
import { Role } from '@shared/models/user.model';
import { fakeToken } from '../../../testing/session';
import { Login } from './login';

const API = 'http://api.test';

describe('Login', () => {
  let page: HTMLElement;
  let loader: HarnessLoader;
  let backend: HttpTestingController;

  async function open(url = '/auth/login'): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'auth/login', component: Login },
            { path: '**', children: [] },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    page = harness.routeNativeElement!;
    loader = TestbedHarnessEnvironment.loader(harness.fixture);
    backend = TestBed.inject(HttpTestingController);
  }

  async function submit(username = 'fan1', password = 'secret'): Promise<void> {
    const [usernameInput, passwordInput] = await loader.getAllHarnesses(MatInputHarness);
    await usernameInput.setValue(username);
    await passwordInput.setValue(password);
    await (await button()).click();
  }

  const button = () => loader.getHarness(MatButtonHarness);
  const alertText = () => page.querySelector('[role=alert]')?.textContent?.trim();
  const request = () => backend.expectOne(`${API}/auth/login`);

  function succeedAs(role: Role): void {
    const token = fakeToken({ sub: '1', role, exp: Date.now() / 1000 + 3600 });
    request().flush({ token, user: { id: 1, username: 'x', firstName: 'X', lastName: 'Y', role } });
  }
  async function failWith(status: number): Promise<void> {
    request().flush({ message: 'x' }, { status, statusText: 'Error' });
    // Any harness call waits for the page to update.
    await (await button()).getText();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  it('should show an error on each empty field and send nothing', async () => {
    await open();
    await submit('', '');
    const fields = await loader.getAllHarnesses(MatFormFieldHarness);
    expect(await Promise.all(fields.map((field) => field.getTextErrors()))).toEqual([
      ['Enter your username.'],
      ['Enter your password.'],
    ]);
  });

  it('should send the username and password', async () => {
    await open();
    await submit('fan1', ' secret ');
    expect(request().request.body).toEqual({ username: 'fan1', password: ' secret ' });
  });

  it('should show different messages for wrong credentials and pending approval', async () => {
    await open();
    await submit();
    await failWith(401);
    expect(alertText()).toContain('Wrong username or password');

    await submit();
    expect(alertText()).toBe('');
    await failWith(403);
    expect(alertText()).toContain('waiting for approval');
  });

  it('should leave server errors to the interceptor', async () => {
    await open();
    await submit();
    await failWith(500);
    expect(alertText()).toBe('');
  });

  it('should disable submit while the request runs, and send it only once', async () => {
    await open();
    await submit();
    expect(await (await button()).isDisabled()).toBe(true);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await failWith(401);
    expect(await (await button()).isDisabled()).toBe(false);
  });

  it.each<[Role, string, string]>([
    ['fan', '/auth/login', '/matches'],
    ['administrator', '/auth/login', '/admin'],
    ['fan', '/auth/login?returnUrl=%2Freservations%3Fpast%3Dtrue', '/reservations?past=true'],
    ['fan', '/auth/login?returnUrl=%2F%2Fevil.test', '/matches'],
  ])('should send a %s from %s to %s', async (role, from, to) => {
    await open(from);
    await submit();
    succeedAs(role);
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(to));
  });

  it('should link to registration', async () => {
    await open();
    expect(page.querySelector('form + p a')?.getAttribute('href')).toBe('/auth/register');
  });
});
