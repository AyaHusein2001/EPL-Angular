import { Component } from '@angular/core';

/**
 * A paper match ticket: the match on top, a stub to tear off below it, and a torn bottom edge.
 * Mark the content of the stub with `stub`. Always light, because club crests need a white
 * background.
 */
@Component({
  selector: 'app-ticket-paper',
  host: { class: 'flex flex-col text-on-surface scheme-light' },
  template: `
    <div class="body flex-1 bg-surface-container-lowest p-5"><ng-content /></div>
    <div class="stub bg-surface-container-lowest px-5 pt-5 pb-8">
      <ng-content select="[stub]" />
    </div>
  `,
  styles: `
    :host {
      --notch: 0.75rem;
      --tooth: 0.875rem;
      /* A shadow on the parts themselves would be cut off by their masks. */
      filter: drop-shadow(
        0 0.5rem 0.75rem color-mix(in srgb, var(--mat-sys-scrim) 40%, transparent)
      );
    }

    /* Each part has a quarter circle cut from two corners. Together they make the side notches. */
    .body {
      border-radius: 1rem 1rem 0 0;
      mask:
        radial-gradient(
            circle at 0 100%,
            transparent var(--notch),
            black calc(var(--notch) + 0.5px)
          )
          left / 51% 100% no-repeat,
        radial-gradient(
            circle at 100% 100%,
            transparent var(--notch),
            black calc(var(--notch) + 0.5px)
          )
          right / 51% 100% no-repeat;
    }

    .stub {
      position: relative;
      /* Hides the hairline that rounding can leave between the parts. */
      margin-top: -0.5px;
      /* The last layer is the row of teeth; the first two stop where it starts. */
      mask:
        radial-gradient(circle at 0 0, transparent var(--notch), black calc(var(--notch) + 0.5px))
          left top / 51% calc(100% - var(--tooth) / 2) no-repeat,
        radial-gradient(
            circle at 100% 0,
            transparent var(--notch),
            black calc(var(--notch) + 0.5px)
          )
          right top / 51% calc(100% - var(--tooth) / 2) no-repeat,
        conic-gradient(from -45deg at 50% 100%, black 90deg, transparent 0) left bottom /
          var(--tooth) calc(var(--tooth) / 2 + 0.5px) round no-repeat;
    }

    /* The perforation, between the notches. */
    .stub::before {
      content: '';
      position: absolute;
      inset: 0 calc(var(--notch) + 0.375rem) auto;
      border-top: 2px dashed var(--mat-sys-outline-variant);
    }
  `,
})
export class TicketPaper {}
