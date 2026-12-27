import { Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [MatButton, RouterLink],
  template: `
    <h1 class="text-3xl font-bold">Page not found</h1>
    <p class="mt-2 mb-6 text-on-surface-variant">
      The address may be mistyped, or the page may have moved.
    </p>
    <a matButton="filled" routerLink="/">Go to the home page</a>
  `,
})
export class NotFound {}
