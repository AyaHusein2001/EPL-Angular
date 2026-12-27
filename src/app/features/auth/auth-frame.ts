import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '@core/layout/logo';

/**
 * Fills the window with a stadium photo beside the login and registration forms, or above them on
 * small screens. The logo is the way back, because these pages have no header.
 */
@Component({
  selector: 'app-auth-frame',
  imports: [Logo, RouterLink],
  template: `
    <div class="grid min-h-dvh grid-rows-[auto_1fr] bg-surface lg:grid-cols-2 lg:grid-rows-1">
      <!-- Stays in view while a long form scrolls. -->
      <div
        class="relative h-48 overflow-hidden text-on-surface scheme-dark sm:h-64 lg:sticky lg:top-0 lg:h-dvh"
      >
        <img class="absolute inset-0 size-full object-cover" src="images/stadium-day.webp" alt="" />
        <div
          class="absolute inset-0 bg-linear-to-t from-surface/95 via-surface/50 to-surface/80"
        ></div>
        <a
          routerLink="/"
          class="absolute top-3 left-3 rounded-full p-2 lg:top-8 lg:left-10"
          aria-label="Egyptian Premier League home"
        >
          <app-logo />
        </a>
        <div class="absolute inset-x-0 bottom-0 p-5 lg:p-12">
          <p class="text-xl font-bold lg:text-4xl">Feel the match from the VIP lounge</p>
          <p class="mt-2 hidden lg:block">
            Follow the 2027 Egyptian Premier League and reserve your seats.
          </p>
        </div>
      </div>
      <div class="px-4 py-8 sm:px-8 lg:flex lg:flex-col lg:justify-center lg:px-12">
        <ng-content />
      </div>
    </div>
  `,
})
export class AuthFrame {}
