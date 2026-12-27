import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Stands in for a page that is not built yet. Uses the route's title as its heading. */
@Component({
  selector: 'app-coming-soon',
  template: `
    <h1 class="text-3xl font-bold">{{ title }}</h1>
    <p class="mt-2 text-on-surface-variant">This page is coming soon.</p>
  `,
})
export class ComingSoon {
  protected readonly title = inject(ActivatedRoute).snapshot.title;
}
