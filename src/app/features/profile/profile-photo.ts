import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize, Observable } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { User } from '@shared/models/user.model';
import { Avatar } from '@shared/ui/avatar';
import { PhotoResizer } from './photo-resizer';

/** Shows and changes the signed-in user's photo. It is saved at once, apart from the form. */
@Component({
  selector: 'app-profile-photo',
  imports: [Avatar, MatButton],
  template: `
    @if (user(); as user) {
      <div class="flex flex-wrap items-center gap-4">
        <app-avatar class="size-24 text-3xl" [user]="user" />
        <div class="flex flex-wrap gap-2">
          <input #file type="file" accept="image/*" hidden (change)="choose(file)" />
          <button
            #changeButton
            matButton="tonal"
            type="button"
            [disabled]="pending()"
            disabledInteractive
            (click)="pending() || file.click()"
          >
            {{ pending() ? 'Saving photo…' : user.photo ? 'Change photo' : 'Add photo' }}
          </button>
          @if (user.photo) {
            <button
              matButton
              type="button"
              [disabled]="pending()"
              disabledInteractive
              (click)="remove(user.id, changeButton)"
            >
              Remove photo
            </button>
          }
        </div>
      </div>
      <div role="alert">
        @if (error()) {
          <p class="mt-4 rounded-lg bg-error-container p-4 text-on-error-container">
            {{ error() }}
          </p>
        }
      </div>
    }
  `,
})
export class ProfilePhoto {
  private readonly auth = inject(Auth);
  private readonly userApi = inject(UserApi);
  private readonly resizer = inject(PhotoResizer);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly user = this.auth.user;
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected async choose(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    const id = this.user()?.id;
    // Empty it, so choosing the same file again is noticed.
    input.value = '';
    if (!file || id === undefined || this.pending()) return;

    this.error.set('');
    this.pending.set(true);
    let photo: string;
    try {
      photo = await this.resizer.resize(file);
    } catch {
      this.pending.set(false);
      this.error.set('This file could not be read as a picture. Try a JPEG or PNG.');
      return;
    }
    this.save(this.userApi.setPhoto(id, photo), 'Your photo was saved.');
  }

  /** This button disappears afterwards, so the focus moves to the one that stays. */
  protected remove(id: number, stays: MatButton): void {
    if (this.pending()) return;
    this.error.set('');
    this.pending.set(true);
    stays.focus();
    this.save(this.userApi.removePhoto(id), 'Your photo was removed.');
  }

  private save(request: Observable<User>, message: string): void {
    request
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.auth.updateUser(user);
          this.snackBar.open(message, 'Close', { duration: 8000 });
        },
        // Other errors, such as no connection, are shown by the error interceptor.
        error: ({ status, error }: HttpErrorResponse) => {
          if (status === 400) {
            this.error.set(error?.message ?? 'This photo could not be saved. Try another one.');
          }
        },
      });
  }
}
