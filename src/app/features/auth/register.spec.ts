import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '@core/config/api-url';
import { Register } from './register';

const URL = 'http://api.test/auth/register';
const TEXT = {
  Username: 'nour',
  Email: 'nour@example.com',
  Password: 'Secret2027',
  'Confirm password': 'Secret2027',
  'First name': 'Nour',
  'Last name': 'Samy',
  'Birth date': '31/01/2000',
};
const CHOICES = { Gender: 'Female', City: 'Cairo', 'Register as': 'Fan' };

describe('Register', () => {
  let fixture: ComponentFixture<Register>;
  let page: HTMLElement;
  let loader: HarnessLoader;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: 'http://api.test' },
      ],
    });
    fixture = TestBed.createComponent(Register);
    page = fixture.nativeElement;
    document.body.append(page);
    loader = TestbedHarnessEnvironment.loader(fixture);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  const field = (label: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: label }));
  const errorsOf = async (label: string) => (await field(label)).getTextErrors();

  async function type(label: string, value: string): Promise<void> {
    const input = (await (await field(label)).getControl(MatInputHarness))!;
    await input.setValue(value);
    await input.blur();
  }
  async function choose(label: string, text: string): Promise<void> {
    const select = (await (await field(label)).getControl(MatSelectHarness))!;
    await select.clickOptions({ text });
  }
  async function fillIn(): Promise<void> {
    for (const [label, value] of Object.entries(TEXT)) await type(label, value);
    for (const [label, text] of Object.entries(CHOICES)) await choose(label, text);
  }
  const button = () => loader.getHarness(MatButtonHarness.with({ selector: '[type=submit]' }));
  const submit = async () => (await button()).click();

  it('should require every field except address', async () => {
    await submit();
    const fields = await loader.getAllHarnesses(MatFormFieldHarness);
    const missing: (string | null)[] = [];
    for (const each of fields) if (await each.hasErrors()) missing.push(await each.getLabel());
    expect(missing).toEqual([
      'Username',
      'Email',
      'Password',
      'Confirm password',
      'First name',
      'Last name',
      'Birth date',
      'Gender',
      'City',
      'Register as',
    ]);
    expect(document.activeElement?.getAttribute('formControlName')).toBe('username');
  });

  it.each([
    ['Email', 'nour@example', 'Enter an email like name@example.com.'],
    [
      'Password',
      'secret',
      'Use 8 or more characters, with a small letter, a capital and a number.',
    ],
    ['Birth date', '01/01/2999', 'Enter a birth date in the past.'],
    ['First name', '   ', 'Enter your first name.'],
  ])('should reject the %s "%s"', async (label, value, message) => {
    await type(label, value);
    expect(await errorsOf(label)).toEqual([message]);
  });

  it('should compare the passwords again when either one changes', async () => {
    await type('Password', 'Secret2027');
    await type('Confirm password', 'Secret2028');
    expect(await errorsOf('Confirm password')).toEqual(['The passwords do not match.']);
    await type('Password', 'Secret2028');
    expect(await errorsOf('Confirm password')).toEqual([]);
    await type('Password', 'Secret2029');
    expect(await errorsOf('Confirm password')).toEqual(['The passwords do not match.']);
  });

  it('should offer only the fan and manager roles', async () => {
    const select = (await (await field('Register as')).getControl(MatSelectHarness))!;
    await select.open();
    const options = await select.getOptions();
    expect(await Promise.all(options.map((option) => option.getText()))).toEqual([
      'Fan',
      'Manager',
    ]);
  });

  it('should send the details once, then explain the approval', async () => {
    await fillIn();
    await submit();
    expect(await (await button()).isDisabled()).toBe(true);
    page.querySelector('form')!.dispatchEvent(new Event('submit'));

    const call = backend.expectOne(URL);
    expect(call.request.body).toEqual({
      username: 'nour',
      email: 'nour@example.com',
      password: 'Secret2027',
      firstName: 'Nour',
      lastName: 'Samy',
      birthDate: '2000-01-31',
      gender: 'female',
      city: 'Cairo',
      role: 'fan',
    });
    call.flush({}, { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    expect(page.textContent).toContain('An administrator must approve your account');
    expect(page.querySelector('form')).toBeNull();
    expect(document.activeElement?.textContent).toContain('Account created');
  });

  it('should show a taken username on its field until it changes', async () => {
    await fillIn();
    await submit();
    backend.expectOne(URL).flush({ message: 'x' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(await errorsOf('Username')).toEqual(['This username is already in use.']);
    expect(document.activeElement?.getAttribute('formControlName')).toBe('username');
    await type('Username', 'nour2');
    expect(await errorsOf('Username')).toEqual([]);
  });

  it("should show the server's reason when it rejects the details", async () => {
    await fillIn();
    await submit();
    backend
      .expectOne(URL)
      .flush({ message: 'Choose a city.' }, { status: 400, statusText: 'Bad Request' });
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Choose a city.');
  });
});
