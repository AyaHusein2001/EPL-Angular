import { Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  // Stays at the bottom, except in low windows, where the page needs the space.
  host: { class: 'z-20 tall:sticky tall:bottom-0' },
  template: `
    <footer class="border-t border-outline-variant bg-surface/80 backdrop-blur-md scheme-dark">
      <p class="mx-auto max-w-6xl px-4 py-3 text-xs sm:text-sm text-on-surface-variant">
        Egyptian Premier League, 2027 season. A demo project: no real tickets are sold.
      </p>
    </footer>
  `,
})
export class Footer {}
