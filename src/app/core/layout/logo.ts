import { Component } from '@angular/core';

/** The league's ball and short name. Put it inside a link that has its own label. */
@Component({
  selector: 'app-logo',
  host: { class: 'flex items-center gap-2 text-xl font-bold text-primary' },
  template: `
    <svg
      class="size-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path fill="currentColor" d="M12 8l3.8 2.8-1.45 4.4h-4.7L8.2 10.8z" />
      <path d="M12 8V2.5M15.8 10.8l5.2-1.7M14.35 15.2l3.2 4.5M9.65 15.2l-3.2 4.5M8.2 10.8L3 9.1" />
    </svg>
    EPL 2027
  `,
})
export class Logo {}
