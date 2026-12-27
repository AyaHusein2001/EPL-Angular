import { HttpErrorResponse } from '@angular/common/http';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { User } from '@shared/models/user.model';
import { PROFILE_ROUTES } from './profile.routes';

const SALMA: User = {
  id: 3,
  username: 'fan1',
  firstName: 'Salma',
  lastName: 'Adel',
  birthDate: '1999-06-04',
  gender: 'female',
  city: 'Alexandria',
  address: '5 Corniche Road',
  email: 'fan1@example.com',
  role: 'fan',
  status: 'approved',
};
const DETAILS = {
  firstName: 'Salma',
  lastName: 'Adel',
  birthDate: '1999-06-04',
  gender: 'female',
  city: 'Alexandria',
  address: '5 Corniche Road',
};

@Component({ template: 'Other page' })
class Other {}

describe('Profile', () => {
  const get = vi.fn<UserApi['get']>();
  const update = vi.fn<UserApi['update']>();
  const updateUser = vi.fn();
  const showMessage = vi.fn();
  let harness: RouterTestingHarness;
  let page: HTMLElement;
  let loader: HarnessLoader;

  async function open(response: Observable<User> = of(SALMA)): Promise<void> {
    get.mockReturnValue(response);
    harness = await RouterTestingHarness.create('/profile');
    page = harness.routeNativeElement!;
    document.body.append(harness.fixture.nativeElement);
    loader = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    // The resource loads in a promise, so let it finish.
    await new Promise((resolve) => setTimeout(resolve));
    harness.detectChanges();
  }
  beforeEach(() => {
    get.mockReset();
    update.mockReset().mockReturnValue(of(SALMA));
    updateUser.mockReset();
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'profile', children: PROFILE_ROUTES },
          { path: 'other', component: Other },
        ]),
        { provide: UserApi, useValue: { get, update } },
        {
          provide: Auth,
          useValue: { user: signal(SALMA), isLoggedIn: signal(true), updateUser },
        },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
  });
  afterEach(() => harness.fixture.nativeElement.remove());

  const field = (label: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: label }));
  const errorsOf = async (label: string) => (await field(label)).getTextErrors();
  const input = async (label: string) => (await (await field(label)).getControl(MatInputHarness))!;
  const select = async (label: string) =>
    (await (await field(label)).getControl(MatSelectHarness))!;
  async function type(label: string, value: string): Promise<void> {
    await (await input(label)).setValue(value);
    await (await input(label)).blur();
  }
  const click = async (text: string) =>
    (await loader.getHarness(MatButtonHarness.with({ text }))).click();
  const labels = async () =>
    Promise.all((await loader.getAllHarnesses(MatFormFieldHarness)).map((one) => one.getLabel()));
  const refuse = (status: number, error: object) =>
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status, error })));
  async function fillInPasswords(): Promise<void> {
    await click('Change password');
    await type('Current password', 'Demo@2027');
    await type('New password', 'Secret2028');
    await type('Confirm new password', 'Secret2028');
  }

  it('should open with the current details, and username and email locked', async () => {
    await open();
    expect(get).toHaveBeenCalledExactlyOnceWith(3);
    const values = {
      Username: 'fan1',
      Email: 'fan1@example.com',
      'First name': 'Salma',
      'Last name': 'Adel',
      'Birth date': '04/06/1999',
      'Address (optional)': '5 Corniche Road',
    };
    for (const [label, value] of Object.entries(values)) {
      expect(await (await input(label)).getValue(), label).toBe(value);
      const locked = label === 'Username' || label === 'Email';
      expect(await (await input(label)).isReadonly(), label).toBe(locked);
    }
    expect(await (await select('Gender')).getValueText()).toBe('Female');
    expect(await (await select('City')).getValueText()).toBe('Alexandria');
  });

  it('should save every detail, without username, email or passwords', async () => {
    const response = new Subject<User>();
    update.mockReturnValue(response);
    await open();
    await type('First name', 'Sara');
    await type('Last name', 'Nabil');
    await type('Birth date', '02/01/1998');
    await (await select('Gender')).clickOptions({ text: 'Male' });
    await (await select('City')).clickOptions({ text: 'Giza' });
    await type('Address (optional)', ' ');
    await click('Save changes');
    await click('Saving…');
    expect(update).toHaveBeenCalledExactlyOnceWith(3, {
      firstName: 'Sara',
      lastName: 'Nabil',
      birthDate: '1998-01-02',
      gender: 'male',
      city: 'Giza',
    });

    const saved = { ...SALMA, firstName: 'Sara' };
    response.next(saved);
    response.complete();
    await new Promise((resolve) => setTimeout(resolve));
    expect(updateUser).toHaveBeenCalledExactlyOnceWith(saved);
    expect(showMessage.mock.calls[0][0]).toBe('Your profile was saved.');
  });

  it.each([
    ['First name', '  ', 'Enter your first name.'],
    ['Last name', '', 'Enter your last name.'],
    ['Birth date', '', 'Enter your full birth date.'],
    ['Birth date', '01/01/2999', 'Enter a birth date in the past.'],
  ])('should refuse the %s "%s"', async (label, value, message) => {
    await open();
    await type(label, value);
    await click('Save changes');
    expect(await errorsOf(label)).toEqual([message]);
    expect(update).not.toHaveBeenCalled();
  });

  describe('password', () => {
    it('should need the current password and a strong new one, twice', async () => {
      await open();
      expect(await labels()).not.toContain('Current password');
      await click('Change password');
      await click('Save changes');
      expect(await errorsOf('Current password')).toEqual(['Enter your current password.']);
      expect(document.activeElement?.getAttribute('formControlName')).toBe('currentPassword');
      await type('Current password', 'Demo@2027');
      await type('New password', 'weak');
      expect((await errorsOf('New password'))[0]).toContain('Use 8 or more characters');
      await type('New password', 'Secret2028');
      await type('Confirm new password', 'Secret2028');
      await type('New password', 'Secret2029');
      expect(await errorsOf('Confirm new password')).toEqual(['The passwords do not match.']);
      await click('Save changes');
      expect(update).not.toHaveBeenCalled();
    });

    it('should send it, then hide the fields', async () => {
      await open();
      await fillInPasswords();
      await click('Save changes');
      expect(update).toHaveBeenCalledExactlyOnceWith(3, {
        ...DETAILS,
        currentPassword: 'Demo@2027',
        newPassword: 'Secret2028',
      });
      expect(await labels()).not.toContain('Current password');
      expect(document.activeElement).toBe(page.querySelector('h1'));
    });

    it('should not send it after choosing to keep the current one', async () => {
      await open();
      await fillInPasswords();
      await click('Keep current password');
      await click('Save changes');
      expect(update).toHaveBeenCalledExactlyOnceWith(3, DETAILS);
    });

    it('should say on the field when the current password is wrong', async () => {
      refuse(400, { message: 'x', field: 'currentPassword' });
      await open();
      await fillInPasswords();
      await click('Save changes');
      expect(await errorsOf('Current password')).toEqual(['This is not your current password.']);
      expect(document.activeElement?.getAttribute('formControlName')).toBe('currentPassword');
      await type('Current password', 'Demo@2028');
      expect(await errorsOf('Current password')).toEqual([]);
    });
  });

  it('should show why the API refused the details', async () => {
    refuse(400, { message: 'city must be an Egyptian governorate.' });
    await open();
    await click('Save changes');
    expect(page.querySelector('form [role=alert]')!.textContent).toContain('city must be');
    expect(updateUser).not.toHaveBeenCalled();
  });

  describe('leaving', () => {
    const leave = () => TestBed.inject(Router).navigateByUrl('/other');
    // Read directly: harnesses wait for the navigation, which waits for the answer to the dialog.
    const dialog = () => document.querySelector('mat-dialog-container');
    async function answer(text: string): Promise<void> {
      await vi.waitFor(() => expect(dialog()).not.toBeNull());
      [...dialog()!.querySelectorAll('button')]
        .find((button) => button.textContent!.trim() === text)!
        .click();
    }

    it.each([
      ['a changed detail', () => type('First name', 'Sara')],
      [
        'a typed password',
        async () => {
          await click('Change password');
          await type('Current password', 'x');
        },
      ],
    ])('should ask first with %s', async (_name, change) => {
      await open();
      await change();
      const closing = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(closing);
      expect(closing.defaultPrevented).toBe(true);
      let left = leave();
      await answer('Keep editing');
      expect(await left).toBe(false);
      await vi.waitFor(() => expect(dialog()).toBeNull());
      left = leave();
      await answer('Leave page');
      expect(await left).toBe(true);
    });

    it.each([
      ['without changes', async () => undefined],
      [
        'after changing something back',
        async () => {
          await type('First name', 'Sara');
          await type('First name', 'Salma');
        },
      ],
      [
        'after saving',
        async () => {
          await type('First name', 'Sara');
          await fillInPasswords();
          await click('Save changes');
        },
      ],
    ])('should not ask %s', async (_name, change) => {
      await open();
      await change();
      expect(await leave()).toBe(true);
    });
  });

  it('should show loading, then the form', async () => {
    const response = new Subject<User>();
    await open(response);
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading your profile');
    response.next(SALMA);
    response.complete();
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();
    expect(page.querySelector('form')).toBeTruthy();
  });

  it('should show an error if loading fails, and load again on request', async () => {
    await open(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(page.textContent).toContain('Your profile could not be loaded.');
    get.mockReturnValue(of(SALMA));
    await click('Try again');
    await new Promise((resolve) => setTimeout(resolve));
    expect(await (await input('First name')).getValue()).toBe('Salma');
  });
});
