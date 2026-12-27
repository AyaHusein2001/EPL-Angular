import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, of, Subject, throwError } from 'rxjs';
import { UserApi } from '@core/api/user-api';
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

describe('Users', () => {
  const list = vi.fn<UserApi['list']>();
  const approve = vi.fn<UserApi['approve']>();
  const showMessage = vi.fn();
  let fixture: ComponentFixture<Users>;
  let page: HTMLElement;

  async function open(response: Observable<User[]> = of([APPROVED, NOUR, OMAR])): Promise<void> {
    list.mockReturnValue(response);
    fixture = TestBed.createComponent(Users);
    page = fixture.nativeElement;
    document.body.append(page);
    fixture.detectChanges();
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
  }
  const names = () => [...page.querySelectorAll('h3')].map((name) => name.textContent!.trim());
  const buttons = () => TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness);
  const alert = () => page.querySelector('[role=alert]')!.textContent!.trim();

  beforeEach(() => {
    list.mockReset();
    approve.mockReset().mockReturnValue(of({ ...NOUR, status: 'approved' }));
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: UserApi, useValue: { list, approve } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
  });
  afterEach(() => page.remove());

  it('should list only pending users, with what is needed to decide', async () => {
    await open();
    await fixture.whenStable();
    expect(names()).toEqual(['Nour Samy', 'Omar Samy']);
    const details = [...page.querySelector('li')!.querySelectorAll('dt')].map((term) => [
      term.textContent,
      term.nextElementSibling!.textContent,
    ]);
    expect(details).toEqual([
      ['Requested role', 'Manager'],
      ['Username', 'nour99'],
      ['Email', 'nour@example.com'],
      ['City', 'Luxor'],
    ]);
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
    expect(document.activeElement).toBe(page.querySelector('h2'));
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
});
