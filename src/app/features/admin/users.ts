import { TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { User } from '@shared/models/user.model';

@Component({
  selector: 'app-users',
  imports: [MatButton, MatCardModule, MatProgressSpinner, TitleCasePipe],
  templateUrl: './users.html',
})
export class Users {
  private readonly userApi = inject(UserApi);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly request = rxResource({ stream: () => this.userApi.list() });
  protected readonly pending = computed(() =>
    this.request.hasValue()
      ? this.request.value().filter(({ status }) => status === 'pending')
      : [],
  );
  /** The user being approved, if any. */
  protected readonly approvingId = signal<number | undefined>(undefined);
  protected readonly error = signal('');

  protected approve({ id, firstName, lastName }: User): void {
    // The button keeps its focus while disabled, so it can still be clicked.
    if (this.approvingId() !== undefined) return;
    this.error.set('');
    this.approvingId.set(id);
    this.userApi
      .approve(id)
      .pipe(
        finalize(() => this.approvingId.set(undefined)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (approved) => {
          this.request.update((users) => users?.map((user) => (user.id === id ? approved : user)));
          this.focusHeading();
          this.snackBar.open(
            `${firstName} ${lastName} can now log in as a ${approved.role}.`,
            'Close',
            { duration: 8000 },
          );
        },
        // Other errors, such as no connection, are shown by the error interceptor.
        error: ({ status }: HttpErrorResponse) => {
          if (status !== 404) return;
          this.error.set(`The account of ${firstName} ${lastName} no longer exists.`);
          this.refresh();
        },
      });
  }

  protected refresh(): void {
    this.request.reload();
    this.focusHeading();
  }

  /** The button that was used disappears, so this moves the focus somewhere that stays. */
  private focusHeading(): void {
    this.heading().nativeElement.focus();
  }
}
