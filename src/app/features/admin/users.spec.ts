import { HttpErrorResponse } from '@angular/common/http';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { User } from '@shared/models/user.model';
import { Users } from './users';

const NOUR: User = {
  id: 5,
  username: 'nour99',
  firstName: 'Nour',
  lastName: 'Samy',
  birthDate: '2000-01-01',
  gender: 'female',
  city: 'Luxor',
  email: 'nour@example.com',
  role: 'manager',
  status: 'pending',
};
const OMAR: User = { ...NOUR, id: 6, username: 'omar', firstName: 'Omar', role: 'fan' };
const APPROVED: User = { ...NOUR, id: 3, firstName: 'Mona', status: 'approved' };
const ADMIN: User = {
  ...APPROVED,
  id: 1,
  username: 'admin',
  firstName: 'Aida',
  email: 'boss@example.com',
  role: 'administrator',
};
const FAN: User = { ...APPROVED, id: 4, username: 'Fan1', firstName: 'Salma', role: 'fan' };

describe('Users', () => {
  const list = vi.fn<UserApi['list']>();
  const approve = vi.fn<UserApi['approve']>();
  const remove = vi.fn<UserApi['remove']>();
  const showMessage = vi.fn();
  let fixture: ComponentFixture<Users>;
  let page: HTMLElement;

  async function open(
    response: Observable<User[]> = of([APPROVED, NOUR, OMAR]),
    pendingOnly = true,
  ): Promise<void> {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { data: pendingOnly ? { pendingOnly } : {} } },
    });
    list.mockReturnValue(response);
    fixture = TestBed.createComponent(Users);
    page = fixture.nativeElement;
    document.body.append(page);
    fixture.detectChanges();
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
  }
  const names = () => [...page.querySelectorAll('li h2')].map((name) => name.textContent!.trim());
  const buttons = (text: string | RegExp = /^(Approv|Try)/) =>
    TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness.with({ text }));
  const alert = () => page.querySelector('[role=alert]')!.textContent!.trim();

  beforeEach(() => {
    list.mockReset();
    approve.mockReset().mockReturnValue(of({ ...NOUR, status: 'approved' }));
    remove.mockReset().mockReturnValue(of(undefined));
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: UserApi, useValue: { list, approve, remove } },
        { provide: Auth, useValue: { user: signal({ id: ADMIN.id }) } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
  });
  afterEach(() => page.remove());

  it('should list only pending users, with what is needed to decide', async () => {
    await open();
    await fixture.whenStable();
    expect(names()).toEqual(['Nour Samy', 'Omar Samy']);
    expect(page.querySelector('h1')!.textContent.trim()).toBe('Waiting for approval');
    const [, account, request] = page.querySelector('li')!.querySelectorAll('h2, p');
    expect(account.textContent.trim()).toBe('nour99, nour@example.com');
    expect(request.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Requested role: Manager, city: Luxor',
    );
  });

  it('should search the pending users, without a status filter', async () => {
    await open();
    await fixture.whenStable();
    const loader = TestbedHarnessEnvironment.loader(fixture);
    expect(await loader.getAllHarnesses(MatSelectHarness)).toHaveLength(1);
    await (await loader.getHarness(MatInputHarness)).setValue('omar');
    expect(names()).toEqual(['Omar Samy']);
  });

  it('should approve one user at a time, then take them off the list', async () => {
    const response = new Subject<User>();
    approve.mockReturnValue(response);
    await open();
    const [first, second] = await buttons();
    expect(await (await first.host()).getAttribute('aria-label')).toBe('Approve Nour Samy');
    await first.click();
    expect(await first.getText()).toBe('Approving…');
    expect(await second.isDisabled()).toBe(true);
    page.querySelectorAll<HTMLElement>('li button').forEach((button) => button.click());
    expect(approve).toHaveBeenCalledExactlyOnceWith(5);

    response.next({ ...NOUR, status: 'approved' });
    response.complete();
    await fixture.whenStable();
    expect(names()).toEqual(['Omar Samy']);
    expect(showMessage.mock.calls[0][0]).toBe('Nour Samy can now log in as a manager.');
    expect(document.activeElement).toBe(page.querySelector('h1'));
    expect(await (await buttons())[0].isDisabled()).toBe(false);
  });

  it('should say when the account no longer exists, and refresh the list', async () => {
    approve.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await open();
    list.mockReturnValue(of([OMAR]));
    await (await buttons())[0].click();
    expect(alert()).toBe('The account of Nour Samy no longer exists.');
    expect(names()).toEqual(['Omar Samy']);
    expect(showMessage).not.toHaveBeenCalled();
  });

  it('should keep the list and allow another try after a connection error', async () => {
    approve.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await open();
    await (await buttons())[0].click();
    expect(names()).toEqual(['Nour Samy', 'Omar Samy']);
    expect(await (await buttons())[0].isDisabled()).toBe(false);
  });

  it('should show loading, then that nobody is waiting', async () => {
    const response = new Subject<User[]>();
    await open(response);
    expect(page.querySelector('[role=status]')?.textContent).toContain('Loading users');
    response.next([APPROVED]);
    response.complete();
    await fixture.whenStable();
    expect(page.textContent).toContain('Nobody is waiting for approval.');
  });

  it('should show an error if loading fails, and load again on request', async () => {
    await open(throwError(() => new HttpErrorResponse({ status: 500 })));
    await fixture.whenStable();
    expect(page.textContent).toContain('The users could not be loaded.');
    expect(page.textContent).not.toContain('Nobody is waiting');
    list.mockReturnValue(of([NOUR]));
    await (await buttons())[0].click();
    expect(names()).toEqual(['Nour Samy']);
  });

  it('should reject a pending user after confirmation', async () => {
    await open(of([APPROVED, NOUR]));
    await fixture.whenStable();
    await (await buttons('Remove'))[0].click();
    const root = TestbedHarnessEnvironment.documentRootLoader(fixture);
    await (await root.getHarness(MatButtonHarness.with({ text: 'Remove account' }))).click();
    await vi.waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith(5));
    await fixture.whenStable();
    expect(page.textContent).toContain('Nobody is waiting for approval.');
    expect(document.activeElement).toBe(page.querySelector('h1'));
  });

  describe('all users', () => {
    const USERS = [ADMIN, APPROVED, FAN, NOUR];
    let root: HarnessLoader;
    const search = () => root.getHarness(MatInputHarness);
    const count = () => page.querySelector('[role=status]')!.textContent!.trim();
    async function choose(index: number, text: string): Promise<void> {
      await (await root.getAllHarnesses(MatSelectHarness))[index].clickOptions({ text });
    }
    const removeButton = (name: string) =>
      root.getHarness(MatButtonHarness.with({ selector: `[aria-label="Remove ${name}"]` }));
    async function answer(label: string): Promise<void> {
      const dialog = await root.getHarness(MatDialogHarness);
      await (await dialog.getHarness(MatButtonHarness.with({ text: label }))).click();
      // The dialog reports the answer only after its closing animation.
      await vi.waitFor(async () =>
        expect(await root.getAllHarnesses(MatDialogHarness)).toEqual([]),
      );
      await fixture.whenStable();
    }
    beforeEach(async () => {
      await open(of(USERS), false);
      root = TestbedHarnessEnvironment.documentRootLoader(fixture);
      await fixture.whenStable();
    });

    it.each([
      ['  SALMA sa', ['Salma Samy']],
      ['fan1', ['Salma Samy']],
      ['boss@', ['Aida Samy']],
      ['nobody', []],
    ])('should search for "%s" by name, username and email', async (text, expected) => {
      await (await search()).setValue(text);
      expect(names()).toEqual(expected);
      expect(count()).toBe(`${expected.length} ${expected.length === 1 ? 'user' : 'users'}`);
    });

    it('should filter by role and status together, and clear the filters', async () => {
      await choose(0, 'Manager');
      expect(names()).toEqual(['Mona Samy', 'Nour Samy']);
      await choose(1, 'Pending');
      expect(names()).toEqual(['Nour Samy']);
      await (await search()).setValue('mona');
      expect(page.textContent).toContain('No users fit these filters.');
      await (await buttons('Clear filters'))[0].click();
      expect(names()).toHaveLength(4);
      expect(await (await search()).getValue()).toBe('');
    });

    it('should ask first, naming the user', async () => {
      await (await removeButton('Salma Samy')).click();
      const text = await (await root.getHarness(MatDialogHarness)).getText();
      expect(text).toContain('Salma Samy (Fan1)');
      expect(text).toContain('reservations for upcoming matches are cancelled');
      await answer('Keep account');
      expect(remove).not.toHaveBeenCalled();
      expect(names()).toHaveLength(4);
    });

    it('should remove the user after confirmation', async () => {
      await (await removeButton('Salma Samy')).click();
      await answer('Remove account');
      expect(remove).toHaveBeenCalledExactlyOnceWith(4);
      expect(names()).toEqual(['Aida Samy', 'Mona Samy', 'Nour Samy']);
      expect(showMessage.mock.calls[0][0]).toBe('The account of Salma Samy was removed.');
      expect(document.activeElement).toBe(page.querySelector('h1'));
    });

    it('should leave approving to the approvals page', async () => {
      expect(page.querySelector('h1')!.textContent.trim()).toBe('Users');
      expect(names()).toContain('Nour Samy');
      expect(await buttons()).toEqual([]);
    });

    it('should not offer to remove your own account', () => {
      const own = page.querySelector('li')!;
      expect(own.textContent).toContain('Aida');
      expect(own.textContent).toContain('Your account');
      expect(own.querySelector('button')).toBeNull();
    });

    it('should block other actions while removing', async () => {
      remove.mockReturnValue(new Subject<void>());
      await (await removeButton('Salma Samy')).click();
      await answer('Remove account');
      expect(await (await removeButton('Salma Samy')).getText()).toBe('Removing…');
      page.querySelectorAll<HTMLElement>('li button').forEach((button) => button.click());
      expect(await root.getAllHarnesses(MatDialogHarness)).toEqual([]);
      expect(remove).toHaveBeenCalledOnce();
      expect(approve).not.toHaveBeenCalled();
    });

    it.each([
      [404, 'The account of Salma Samy no longer exists.'],
      [409, 'Refused.'],
    ])('should show a %i from the server and refresh the list', async (status, expected) => {
      remove.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status, error: { message: 'Refused.' } })),
      );
      list.mockReturnValue(of([ADMIN]));
      await (await removeButton('Salma Samy')).click();
      await answer('Remove account');
      expect(alert()).toBe(expected);
      expect(names()).toEqual(['Aida Samy']);
      expect(showMessage).not.toHaveBeenCalled();
    });
  });
});
