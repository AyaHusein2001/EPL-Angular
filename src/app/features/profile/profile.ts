import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, inject, resource, signal, viewChild } from '@angular/core';
import {
  disabled,
  form,
  FormField,
  FormRoot,
  required,
  TreeValidationResult,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { HasUnsavedChanges } from '@core/guards/unsaved-changes';
import { Gender, ProfileInput, User } from '@shared/models/user.model';
import { provideIsoDates, yesterday } from '@shared/dates/iso-dates';
import { GOVERNORATES } from '@shared/validators/account-rules';
import {
  requiredText,
  pastBirthDate,
  sameAs,
  strongPassword,
} from '@shared/validators/field-validators';
import { ProfilePhoto } from './profile-photo';
import { FieldError } from '@shared/ui/field-error';

@Component({
  selector: 'app-profile',
  imports: [
    FieldError,
    FormField,
    FormRoot,
    MatButton,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    MatSelectModule,
    ProfilePhoto,
  ],
  templateUrl: './profile.html',
  providers: [provideIsoDates()],
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class Profile implements HasUnsavedChanges {
  private readonly auth = inject(Auth);
  private readonly userApi = inject(UserApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly governorates = GOVERNORATES;
  /** The date picker takes only the days a birth date can be. */
  protected readonly birthDateFilter = (day: string | null): boolean =>
    !!day && day >= '1900-01-01' && day <= yesterday();
  protected readonly changingPassword = signal(false);
  protected readonly error = signal('');
  private readonly model = signal(emptyProfile());
  protected readonly form = form(
    this.model,
    (path) => {
      requiredText(path.firstName, 'Enter your first name.');
      requiredText(path.lastName, 'Enter your last name.');
      required(path.birthDate, { message: 'Enter your full birth date.' });
      pastBirthDate(path.birthDate, 'Enter a birth date in the past.');
      required(path.gender, { message: 'Choose your gender.' });
      required(path.city, { message: 'Choose your city.' });
      // Disabled fields are not validated, so these count only while the password is changed.
      for (const password of [path.currentPassword, path.newPassword, path.confirmPassword]) {
        disabled(password, () => !this.changingPassword());
      }
      required(path.currentPassword, { message: 'Enter your current password.' });
      required(path.newPassword, {
        message: 'Use 8 or more characters, with a small letter, a capital and a number.',
      });
      strongPassword(
        path.newPassword,
        'Use 8 or more characters, with a small letter, a capital and a number.',
      );
      required(path.confirmPassword, { message: 'Enter the new password again.' });
      sameAs(path.confirmPassword, path.newPassword, 'The passwords do not match.');
    },
    {
      name: 'profile',
      submission: {
        action: () => this.update(),
        onInvalid: (form) => form().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );
  protected readonly request = resource({
    params: () => this.auth.user()?.id,
    loader: async ({ params: id }) => {
      const user = await firstValueFrom(this.userApi.get(id));
      this.fillIn(user);
      return user;
    },
  });
  private savedDetails = this.details();

  hasUnsavedChanges(): boolean {
    const { currentPassword, newPassword, confirmPassword } = this.model();
    return (
      this.details() !== this.savedDetails || !!(currentPassword || newPassword || confirmPassword)
    );
  }

  /** The browser shows its own question when the tab is closed or refreshed. */
  protected warnBeforeClosing(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  protected showPasswordFields(show: boolean): void {
    this.model.update((profile) => ({
      ...profile,
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    }));
    this.changingPassword.set(show);
  }

  protected retry(): void {
    this.request.reload();
    // The button disappears while loading, so move focus somewhere that stays.
    this.heading().nativeElement.focus();
  }

  private async update(): Promise<TreeValidationResult> {
    const id = this.request.value()?.id;
    if (id === undefined) return undefined;
    this.error.set('');
    const sent = this.details();
    let user: User;
    try {
      user = await firstValueFrom(this.userApi.update(id, this.input()));
    } catch (e) {
      return this.refusal(e as HttpErrorResponse);
    }
    this.savedDetails = sent;
    this.auth.updateUser(user);
    if (this.changingPassword()) {
      // The focus may be in one of the fields that now disappear.
      this.showPasswordFields(false);
      this.heading().nativeElement.focus();
    }
    this.snackBar.open('Your profile was saved.', 'Close', { duration: 8000 });
    return undefined;
  }

  private fillIn({ firstName, lastName, birthDate, gender, city, address = '' }: User): void {
    this.model.update((profile) => ({
      ...profile,
      firstName,
      lastName,
      birthDate,
      gender,
      city,
      address,
    }));
    this.savedDetails = this.details();
  }

  /** Everything but the passwords, as text that can be compared. */
  private details(): string {
    const { firstName, lastName, birthDate, gender, city, address } = this.model();
    return JSON.stringify([firstName, lastName, birthDate, gender, city, address]);
  }

  private input(): ProfileInput {
    const { confirmPassword: _, currentPassword, newPassword, address, ...values } = this.model();
    // Passwords are sent only while they are changed. The form is valid, so gender is not empty.
    return {
      ...values,
      ...(address.trim() && { address }),
      ...(this.changingPassword() && { currentPassword, newPassword }),
    } as ProfileInput;
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private refusal({ status, error }: HttpErrorResponse): TreeValidationResult {
    if (status !== 400) return undefined;
    if (error?.field === 'currentPassword') {
      this.form.currentPassword().focusBoundControl();
      return [
        {
          kind: 'wrong',
          message: 'This is not your current password.',
          fieldTree: this.form.currentPassword,
        },
      ];
    }
    this.error.set(error?.message ?? 'Please check your details and try again.');
    return undefined;
  }
}

function emptyProfile() {
  return {
    firstName: '',
    lastName: '',
    birthDate: null as string | null,
    gender: '' as Gender | '',
    city: '',
    address: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  };
}
