import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '@core/auth/auth';
import { entryUrl } from '@core/auth/entry-url';
import { SessionUser } from '@core/auth/session';
import { Icon } from '@shared/ui/icon';
import { AuthFrame } from './auth-frame';
import { FieldError } from '@shared/ui/field-error';

@Component({
  selector: 'app-login',
  imports: [
    FieldError,
    Icon,
    AuthFrame,
    MatButton,
    MatFormFieldModule,
    MatInput,
    FormField,
    FormRoot,
    RouterLink,
  ],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  /** Where to go after logging in, from `?returnUrl=`. */
  protected readonly returnUrl = input<string>();

  private readonly model = signal({ username: '', password: '' });
  protected readonly error = signal('');
  protected readonly form = form(
    this.model,
    (path) => {
      required(path.username, { message: 'Enter your username.' });
      required(path.password, { message: 'Enter your password.' });
    },
    {
      submission: {
        action: async () => {
          this.error.set('');
          const { username, password } = this.model();
          let role: SessionUser['role'];
          try {
            ({ role } = await firstValueFrom(this.auth.login(username, password)));
          } catch (e) {
            this.error.set(loginError((e as HttpErrorResponse).status));
            return;
          }
          void this.router.navigateByUrl(entryUrl(role, this.returnUrl() ?? null), {
            replaceUrl: true,
          });
        },
      },
    },
  );
}

/** Connection and server errors return nothing, because the error interceptor shows them. */
function loginError(status: number): string {
  switch (status) {
    case 401:
      return 'Wrong username or password.';
    case 403:
      return 'Your account is waiting for approval by an administrator. Please try again later.';
    default:
      return '';
  }
}
