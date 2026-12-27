import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { form, FormField, FormRoot, required, TreeValidationResult } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Gender, Registration, RegistrationRole } from '@shared/models/user.model';
import { provideIsoDates, yesterday } from '@shared/dates/iso-dates';
import { GOVERNORATES } from '@shared/validators/account-rules';
import {
  emailFormat,
  notBlank,
  pastBirthDate,
  sameAs,
  strongPassword,
} from '@shared/validators/field-validators';
import { Icon } from '@shared/ui/icon';
import { AuthFrame } from './auth-frame';
import { RegistrationApi } from './registration-api';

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
    FormField,
    FormRoot,
    RouterLink,
  ],
  templateUrl: './register.html',
  providers: [provideIsoDates()],
})
export class Register {
  private readonly api = inject(RegistrationApi);
  private readonly successHeading = viewChild<ElementRef<HTMLElement>>('successHeading');

  protected readonly governorates = GOVERNORATES;
  /** The date picker takes only the days a birth date can be. */
  protected readonly birthDateFilter = (day: string | null): boolean =>
    !!day && day >= '1900-01-01' && day <= yesterday();
  private readonly model = signal({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    birthDate: null as string | null,
    gender: '' as Gender | '',
    city: '',
    address: '',
    role: '' as RegistrationRole | '',
  });
  protected readonly error = signal('');
  protected readonly registered = signal(false);
  protected readonly form = form(
    this.model,
    (path) => {
      for (const text of [path.username, path.email, path.firstName, path.lastName]) {
        required(text);
        notBlank(text);
      }
      emailFormat(path.email);
      required(path.password);
      strongPassword(path.password);
      required(path.confirmPassword);
      sameAs(path.confirmPassword, path.password);
      required(path.birthDate);
      pastBirthDate(path.birthDate);
      required(path.gender);
      required(path.city);
      required(path.role);
    },
    {
      name: 'register',
      submission: {
        action: () => this.register(),
        onInvalid: (form) => form().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  constructor() {
    // The form disappears on success, so move focus to the message that replaces it.
    effect(() => this.successHeading()?.nativeElement.focus());
  }

  private async register(): Promise<TreeValidationResult> {
    this.error.set('');
    try {
      await firstValueFrom(this.api.register(this.registration()));
    } catch (e) {
      return this.refusal(e as HttpErrorResponse);
    }
    this.registered.set(true);
    return undefined;
  }

  private registration(): Registration {
    const { confirmPassword: _, address, ...values } = this.model();
    // The form is valid, so gender and role are no longer empty.
    return { ...values, ...(address.trim() && { address }) } as Registration;
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private refusal({ status, error }: HttpErrorResponse): TreeValidationResult {
    if (status === 409) {
      this.form.username().focusBoundControl();
      return [{ kind: 'taken', fieldTree: this.form.username }];
    }
    if (status === 400) {
      this.error.set(error?.message ?? 'Please check your details and try again.');
    }
    return undefined;
  }
}
