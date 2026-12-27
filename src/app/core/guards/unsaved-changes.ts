import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CanDeactivateFn } from '@angular/router';
import { map } from 'rxjs';
import { Auth } from '@core/auth/auth';
import { ConfirmDialog, ConfirmDialogData } from '@shared/ui/confirm-dialog';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Asks before leaving a page with unsaved changes. Closing the tab needs `beforeunload` as well. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (page) => {
  // After logging out, or when the session ends, the changes can no longer be saved.
  if (!inject(Auth).isLoggedIn() || !page.hasUnsavedChanges()) return true;

  const data: ConfirmDialogData = {
    title: 'Leave without saving?',
    message: 'Your changes will be lost.',
    confirmLabel: 'Leave page',
    cancelLabel: 'Keep editing',
  };
  return inject(MatDialog)
    .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
    .afterClosed()
    .pipe(map((leave) => leave === true));
};
