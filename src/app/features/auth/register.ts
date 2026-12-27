import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Gender, Registration, RegistrationRole } from '@shared/models/user.model';
import { provideIsoDates, yesterday } from '@shared/dates/iso-dates';
import { GOVERNORATES } from '@shared/validators/account-rules';
import {
  emailFormat,
  notBlank,
  pastBirthDate,
  sameAs,
  strongPassword,
} from '@shared/validators/account-validators';
import { Icon } from '@shared/ui/icon';
import { AuthFrame } from './auth-frame';
import { RegistrationApi } from './registration-api';

const REQUIRED_TEXT = [Validators.required, notBlank];

@Component({
  selector: 'app-register',
  imports: [
    Icon,
    AuthFrame,
    MatButton,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInput,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './register.html',
  providers: [provideIsoDates()],
})
export class Register {
  private readonly api = inject(RegistrationApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly successHeading = viewChild<ElementRef<HTMLElement>>('successHeading');

  protected readonly governorates = GOVERNORATES;
  protected readonly yesterday = yesterday();
  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', REQUIRED_TEXT],
    email: ['', [...REQUIRED_TEXT, emailFormat]],
    password: ['', [Validators.required, strongPassword]],
    confirmPassword: ['', [Validators.required, sameAs('password')]],
    firstName: ['', REQUIRED_TEXT],
    lastName: ['', REQUIRED_TEXT],
    birthDate: ['', [Validators.required, pastBirthDate]],
    gender: ['' as Gender | '', Validators.required],
    city: ['', Validators.required],
    address: '',
    role: ['' as RegistrationRole | '', Validators.required],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly registered = signal(false);

  constructor() {
    const { password, confirmPassword } = this.form.controls;
    password.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => confirmPassword.updateValueAndValidity());

    // The form disappears on success, so move focus to the message that replaces it.
    effect(() => this.successHeading()?.nativeElement.focus());
  }

  protected submit(): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.focusField('.ng-invalid[formControlName]');
      return;
    }

    this.pending.set(true);
    this.error.set('');
    this.api
      .register(this.registration())
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.registered.set(true),
        error: (error: HttpErrorResponse) => this.showError(error),
      });
  }

  private registration(): Registration {
    const { confirmPassword: _, address, ...values } = this.form.getRawValue();
    // The form is valid, so gender and role are no longer empty.
    return { ...values, ...(address.trim() && { address }) } as Registration;
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private showError({ status, error }: HttpErrorResponse): void {
    if (status === 409) {
      this.form.controls.username.setErrors({ taken: true });
      this.focusField('[formControlName=username]');
    } else if (status === 400) {
      this.error.set(error?.message ?? 'Please check your details and try again.');
    }
  }

  /** Focuses the first field that matches. */
  private focusField(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }
}
