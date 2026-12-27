import { Component, inject, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { Auth } from '@core/auth/auth';
import { SessionUser } from '@core/auth/session';
import { Avatar } from '@shared/ui/avatar';
import { Icon } from '@shared/ui/icon';

@Component({
  selector: 'app-account-menu',
  imports: [Avatar, Icon, MatButton, MatMenuModule],
  template: `
    <button matButton="tonal" type="button" [matMenuTriggerFor]="menu">
      <span class="flex items-center gap-2">
        <app-avatar class="-ml-3 size-8 text-sm" [user]="user()" />
        <span><span class="sr-only">Account: </span>{{ user().firstName }}</span>
        <svg
          class="size-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    </button>
    <mat-menu #menu="matMenu">
      <div
        class="flex items-center gap-3 px-3 py-2 text-sm text-on-surface-variant"
        role="presentation"
      >
        <app-avatar class="size-10 text-base" [user]="user()" />
        <p>
          {{ user().firstName }} {{ user().lastName }}<br />
          <span class="capitalize">{{ user().role }}</span>
        </p>
      </div>
      <button mat-menu-item type="button" (click)="logOut()">
        <span class="flex items-center gap-3"
          ><app-icon class="size-5" name="logout" />Log out</span
        >
      </button>
    </mat-menu>
  `,
})
export class AccountMenu {
  readonly user = input.required<SessionUser>();
  readonly loggedOut = output();

  private readonly auth = inject(Auth);

  protected logOut(): void {
    this.auth.logout();
    this.loggedOut.emit();
  }
}
