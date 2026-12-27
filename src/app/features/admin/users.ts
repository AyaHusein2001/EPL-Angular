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
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, finalize, switchMap, tap } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { Role, User, UserStatus } from '@shared/models/user.model';
import { ConfirmDialog, ConfirmDialogData } from '@shared/ui/confirm-dialog';

@Component({
  selector: 'app-users',
  imports: [
    MatButton,
    MatCardModule,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    MatSelectModule,
    TitleCasePipe,
  ],
  templateUrl: './users.html',
})
export class Users {
  private readonly auth = inject(Auth);
  private readonly userApi = inject(UserApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly request = rxResource({ stream: () => this.userApi.list() });
  private readonly all = computed(() => (this.request.hasValue() ? this.request.value() : []));
  protected readonly pending = computed(() =>
    this.all().filter(({ status }) => status === 'pending'),
  );
  protected readonly ownId = computed(() => this.auth.user()?.id);

  protected readonly roles: readonly Role[] = ['fan', 'manager', 'administrator'];
  protected readonly statuses: readonly UserStatus[] = ['approved', 'pending'];
  protected readonly search = signal('');
  /** Empty for all. */
  protected readonly role = signal<Role | ''>('');
  protected readonly status = signal<UserStatus | ''>('');
  protected readonly isFiltered = computed(() => !!(this.search() || this.role() || this.status()));
  protected readonly found = computed(() => {
    const [text, role, status] = [this.search().trim().toLowerCase(), this.role(), this.status()];
    return this.all().filter(
      (user) =>
        (!role || user.role === role) &&
        (!status || user.status === status) &&
        [`${user.firstName} ${user.lastName}`, user.username, user.email].some((value) =>
          value.toLowerCase().includes(text),
        ),
    );
  });
  /** The user being approved, if any. */
  protected readonly approvingId = signal<number | undefined>(undefined);
  /** The user being removed, if any. */
  protected readonly removingId = signal<number | undefined>(undefined);
  protected readonly isBusy = computed(
    () => this.approvingId() !== undefined || this.removingId() !== undefined,
  );
  protected readonly error = signal('');

  protected clearFilters(): void {
    this.search.set('');
    this.role.set('');
    this.status.set('');
  }

  protected approve(user: User): void {
    const { id, firstName, lastName } = user;
    // The button keeps its focus while disabled, so it can still be clicked.
    if (this.isBusy()) return;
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
        error: (error: HttpErrorResponse) => this.showRefusal(error, user),
      });
  }

  /** Asks first. The row disappears afterwards, so `focusAfter` is a heading that stays. */
  protected remove(user: User, focusAfter: HTMLElement): void {
    if (this.isBusy()) return;
    this.error.set('');
    const { id, firstName, lastName, username, role, status } = user;
    const data: ConfirmDialogData = {
      title: 'Remove this account?',
      message:
        `${firstName} ${lastName} (${username}) will not be able to log in. ` +
        (role === 'fan' && status === 'approved'
          ? 'Their reservations for upcoming matches are cancelled. '
          : '') +
        'This cannot be undone.',
      confirmLabel: 'Remove account',
      cancelLabel: 'Keep account',
    };
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        tap(() => this.removingId.set(id)),
        switchMap(() => this.userApi.remove(id)),
        finalize(() => this.removingId.set(undefined)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.request.update((users) => users?.filter((other) => other.id !== id));
          focusAfter.focus();
          this.snackBar.open(`The account of ${firstName} ${lastName} was removed.`, 'Close', {
            duration: 8000,
          });
        },
        error: (error: HttpErrorResponse) => this.showRefusal(error, user),
      });
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private showRefusal({ status, error }: HttpErrorResponse, { firstName, lastName }: User): void {
    if (status !== 404 && status !== 409) return;
    this.error.set(
      status === 409 && error?.message
        ? error.message
        : `The account of ${firstName} ${lastName} no longer exists.`,
    );
    this.refresh();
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
