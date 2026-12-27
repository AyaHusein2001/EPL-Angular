import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize, tap } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { HasUnsavedChanges } from '@core/guards/unsaved-changes';
import { Gender, ProfileInput, User } from '@shared/models/user.model';
import { provideIsoDates, yesterday } from '@shared/dates/iso-dates';
import { GOVERNORATES } from '@shared/validators/account-rules';
import {
  notBlank,
  pastBirthDate,
  sameAs,
  strongPassword,
} from '@shared/validators/account-validators';
import { ProfilePhoto } from './profile-photo';

const REQUIRED_TEXT = [Validators.required, notBlank];

@Component({
  selector: 'app-profile',
  imports: [
    MatButton,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    MatSelectModule,
    ProfilePhoto,
    ReactiveFormsModule,
  ],
  templateUrl: './profile.html',
  providers: [provideIsoDates()],
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class Profile implements HasUnsavedChanges {
  private readonly auth = inject(Auth);
  private readonly userApi = inject(UserApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly governorates = GOVERNORATES;
  protected readonly yesterday = yesterday();
  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', REQUIRED_TEXT],
    lastName: ['', REQUIRED_TEXT],
    birthDate: ['', [Validators.required, pastBirthDate]],
    gender: ['' as Gender | '', Validators.required],
    city: ['', Validators.required],
    address: '',
    // Disabled controls are not validated, so these count only while the password is changed.
    currentPassword: [{ value: '', disabled: true }, Validators.required],
    newPassword: [{ value: '', disabled: true }, [Validators.required, strongPassword]],
    confirmPassword: [{ value: '', disabled: true }, [Validators.required, sameAs('newPassword')]],
  });
  protected readonly request = rxResource({
    params: () => this.auth.user()?.id,
    stream: ({ params: id }) => this.userApi.get(id).pipe(tap((user) => this.fillIn(user))),
  });
  protected readonly changingPassword = signal(false);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  private savedDetails = this.details();

  constructor() {
    const { newPassword, confirmPassword } = this.form.controls;
    newPassword.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (confirmPassword.enabled) confirmPassword.updateValueAndValidity();
    });
  }

  hasUnsavedChanges(): boolean {
    const { currentPassword, newPassword, confirmPassword } = this.form.getRawValue();
    return (
      this.details() !== this.savedDetails || !!(currentPassword || newPassword || confirmPassword)
    );
  }

  /** The browser shows its own question when the tab is closed or refreshed. */
  protected warnBeforeClosing(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  protected showPasswordFields(show: boolean): void {
    const { currentPassword, newPassword, confirmPassword } = this.form.controls;
    for (const control of [currentPassword, newPassword, confirmPassword]) {
      control.reset();
      if (show) control.enable();
      else control.disable();
    }
    this.changingPassword.set(show);
  }

  protected retry(): void {
    this.request.reload();
    // The button disappears while loading, so move focus somewhere that stays.
    this.heading().nativeElement.focus();
  }

  protected save(id: number): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.focusField('.ng-invalid[formControlName]');
      return;
    }
    this.pending.set(true);
    this.error.set('');
    const sent = this.details();
    this.userApi
      .update(id, this.input())
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (user) => {
          this.savedDetails = sent;
          this.auth.updateUser(user);
          if (this.changingPassword()) {
            // The focus may be in one of the fields that now disappear.
            this.showPasswordFields(false);
            this.heading().nativeElement.focus();
          }
          this.snackBar.open('Your profile was saved.', 'Close', { duration: 8000 });
        },
        error: (error: HttpErrorResponse) => this.showError(error),
      });
  }

  private fillIn({ firstName, lastName, birthDate, gender, city, address = '' }: User): void {
    this.form.patchValue({ firstName, lastName, birthDate, gender, city, address });
    this.savedDetails = this.details();
  }

  /** Everything but the passwords, as text that can be compared. */
  private details(): string {
    const { firstName, lastName, birthDate, gender, city, address } = this.form.getRawValue();
    return JSON.stringify([firstName, lastName, birthDate, gender, city, address]);
  }

  private input(): ProfileInput {
    // `value` leaves out disabled controls, so passwords are sent only while they are changed.
    const { confirmPassword: _, address, ...values } = this.form.value;
    // The form is valid, so gender is no longer empty.
    return { ...values, ...(address?.trim() && { address }) } as ProfileInput;
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private showError({ status, error }: HttpErrorResponse): void {
    if (status !== 400) return;
    if (error?.field === 'currentPassword') {
      this.form.controls.currentPassword.setErrors({ wrong: true });
      this.focusField('[formControlName=currentPassword]');
    } else {
      this.error.set(error?.message ?? 'Please check your details and try again.');
    }
  }

  /** Focuses the first field that matches. */
  private focusField(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }
}
