import { TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  ElementRef,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { UserApi } from '@core/api/user-api';
import { Auth } from '@core/auth/auth';
import { Role, User, UserStatus } from '@shared/models/user.model';
import { ConfirmDialog, ConfirmDialogData } from '@shared/ui/confirm-dialog';

/** All users, or only those waiting for approval when the route has `pendingOnly` in its data. */
@Component({
  selector: 'app-users',
  imports: [
    MatButton,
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
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  protected readonly pendingOnly: boolean =
    inject(ActivatedRoute).snapshot.data['pendingOnly'] ?? false;

  protected readonly request = resource({ loader: () => firstValueFrom(this.userApi.list()) });
  /** The users of this page, before the filters. */
  protected readonly users = computed(() => {
    const all = this.request.hasValue() ? this.request.value() : [];
    return this.pendingOnly ? all.filter(({ status }) => status === 'pending') : all;
  });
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
    return this.users().filter(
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

  protected async approve(user: User): Promise<void> {
    const { id, firstName, lastName } = user;
    // The button keeps its focus while disabled, so it can still be clicked.
    if (this.isBusy()) return;
    this.error.set('');
    this.approvingId.set(id);
    let approved: User;
    try {
      approved = await firstValueFrom(this.userApi.approve(id));
    } catch (e) {
      this.showRefusal(e as HttpErrorResponse, user);
      return;
    } finally {
      this.approvingId.set(undefined);
    }
    this.request.update((users) => users?.map((user) => (user.id === id ? approved : user)));
    this.focusHeading();
    this.snackBar.open(`${firstName} ${lastName} can now log in as a ${approved.role}.`, 'Close', {
      duration: 8000,
    });
  }

  /** Asks first. */
  protected async remove(user: User): Promise<void> {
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
    const confirmed = await firstValueFrom(
      this.dialog
        .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
        .afterClosed(),
    );
    if (confirmed !== true) return;

    this.removingId.set(id);
    try {
      await firstValueFrom(this.userApi.remove(id));
    } catch (e) {
      this.showRefusal(e as HttpErrorResponse, user);
      return;
    } finally {
      this.removingId.set(undefined);
    }
    this.request.update((users) => users?.filter((other) => other.id !== id));
    this.focusHeading();
    this.snackBar.open(`The account of ${firstName} ${lastName} was removed.`, 'Close', {
      duration: 8000,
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
