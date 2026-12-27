import { Component, inject, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { Auth } from '@core/auth/auth';
import { SessionUser } from '@core/auth/session';

@Component({
  selector: 'app-account-menu',
  imports: [MatButton, MatMenuModule],
  template: `
    <button matButton="tonal" type="button" [matMenuTriggerFor]="menu">
      <span class="sr-only">Account: </span>{{ user().firstName }}
      <svg
        class="ml-1 inline size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
    <mat-menu #menu="matMenu">
      <p class="px-3 py-2 text-sm text-on-surface-variant" role="presentation">
        {{ user().firstName }} {{ user().lastName }}<br />
        <span class="capitalize">{{ user().role }}</span>
      </p>
      <button mat-menu-item type="button" (click)="logOut()">Log out</button>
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
