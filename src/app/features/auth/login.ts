import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '@core/auth/auth';
import { entryUrl } from '@core/auth/entry-url';
import { SessionUser } from '@core/auth/session';
import { Icon } from '@shared/ui/icon';
import { AuthFrame } from './auth-frame';

@Component({
  selector: 'app-login',
  imports: [
    Icon,
    AuthFrame,
    MatButton,
    MatFormFieldModule,
    MatInput,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected async submit(): Promise<void> {
    // The Enter key can submit even while the button is disabled.
    if (this.form.invalid || this.pending()) return;

    const { username, password } = this.form.getRawValue();
    this.pending.set(true);
    this.error.set('');
    let role: SessionUser['role'];
    try {
      ({ role } = await firstValueFrom(this.auth.login(username, password)));
    } catch (e) {
      this.error.set(loginError((e as HttpErrorResponse).status));
      return;
    } finally {
      this.pending.set(false);
    }
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    void this.router.navigateByUrl(entryUrl(role, returnUrl), { replaceUrl: true });
  }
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
