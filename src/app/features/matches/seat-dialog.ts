import { MatDialogConfig } from '@angular/material/dialog';

/** For dialogs with a seat map: wide enough for the lounge, and dark like the pages. */
export const SEAT_DIALOG: MatDialogConfig = {
  minWidth: 'min(95vw, 40rem)',
  maxWidth: 'min(95vw, 72rem)',
  panelClass: ['scheme-dark', 'text-on-surface'],
  // The heading, so that screen readers start there and not at the buttons below the seats.
  autoFocus: '[mat-dialog-title]',
};
