import { HttpErrorResponse } from '@angular/common/http';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { SessionUser } from '@core/auth/session';
import { User } from '@shared/models/user.model';
import { PhotoResizer } from './photo-resizer';
import { ProfilePhoto } from './profile-photo';

const PHOTO = 'data:image/jpeg;base64,/9j/AAAA';
const SALMA: SessionUser = {
  id: 3,
  username: 'fan1',
  firstName: 'Salma',
  lastName: 'Adel',
  role: 'fan',
};

describe('ProfilePhoto', () => {
  const setPhoto = vi.fn<UserApi['setPhoto']>();
  const removePhoto = vi.fn<UserApi['removePhoto']>();
  const resize = vi.fn<PhotoResizer['resize']>();
  const showMessage = vi.fn();
  const user = signal<SessionUser>(SALMA);
  let fixture: ComponentFixture<ProfilePhoto>;
  let page: HTMLElement;

  beforeEach(async () => {
    user.set(SALMA);
    setPhoto.mockReset().mockReturnValue(of({ ...SALMA, photo: PHOTO } as User));
    removePhoto.mockReset().mockReturnValue(of(SALMA as User));
    resize.mockReset().mockResolvedValue(PHOTO);
    showMessage.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: UserApi, useValue: { setPhoto, removePhoto } },
        { provide: Auth, useValue: { user, updateUser: (changed: User) => user.set(changed) } },
        { provide: PhotoResizer, useValue: { resize } },
        { provide: MatSnackBar, useValue: { open: showMessage } },
      ],
    });
    fixture = TestBed.createComponent(ProfilePhoto);
    page = fixture.nativeElement;
    document.body.append(page);
    await fixture.whenStable();
  });
  afterEach(() => page.remove());

  const file = new File(['x'], 'me.png', { type: 'image/png' });
  async function choose(): Promise<void> {
    const input = page.querySelector('input')!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(resize).toHaveBeenCalled());
    await fixture.whenStable();
  }
  const buttons = async () =>
    Promise.all(
      (await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).map(
        (button) => button.getText(),
      ),
    );
  const click = async (text: string) =>
    (
      await TestbedHarnessEnvironment.loader(fixture).getHarness(MatButtonHarness.with({ text }))
    ).click();

  it('should save a small copy of the chosen photo and show it at once', async () => {
    expect(await buttons()).toEqual(['Add photo']);
    await choose();
    expect(resize).toHaveBeenCalledExactlyOnceWith(file);
    expect(setPhoto).toHaveBeenCalledExactlyOnceWith(3, PHOTO);
    expect(page.querySelector('img')!.src).toBe(PHOTO);
    expect(await buttons()).toEqual(['Change photo', 'Remove photo']);
    expect(showMessage.mock.calls[0][0]).toBe('Your photo was saved.');
  });

  it('should remove the photo and keep the focus on the page', async () => {
    user.set({ ...SALMA, photo: PHOTO });
    await click('Remove photo');
    expect(removePhoto).toHaveBeenCalledExactlyOnceWith(3);
    expect(page.querySelector('img')).toBeNull();
    expect(document.activeElement?.textContent).toContain('Add photo');
  });

  it('should refuse a file that is not a picture', async () => {
    resize.mockRejectedValue(new Error('not a picture'));
    await choose();
    expect(page.querySelector('[role=alert]')!.textContent).toContain('could not be read');
    expect(setPhoto).not.toHaveBeenCalled();
    expect(await buttons()).toEqual(['Add photo']);
  });

  it('should show why the API refused the photo', async () => {
    setPhoto.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Too big.' } })),
    );
    await choose();
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Too big.');
    expect(page.querySelector('img')).toBeNull();
  });
});
