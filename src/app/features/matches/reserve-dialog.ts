import {
  afterNextRender,
  Component,
  DestroyRef,
  inject,
  input,
  ViewContainerRef,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ReserveSeats } from './reserve-seats';
import { SEAT_DIALOG } from './seat-dialog';

/**
 * Shows the seat selection in a dialog over the match page, for as long as its route is open.
 * It has a route so that a refresh, the Back button and links from the payment page still work.
 */
@Component({ selector: 'app-reserve-dialog', template: '' })
export class ReserveDialog {
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly viewContainerRef = inject(ViewContainerRef);
  /** The router binds the `:id` here. The dialog is not routed, so it is handed on below. */
  protected readonly id = input<string>();
  protected readonly seats = input<string>();

  constructor() {
    // Opened any earlier, while the router creates this component, it would stay empty at first
    // and would not receive the focus.
    afterNextRender(() => void this.open());
  }

  private async open(): Promise<void> {
    const dialog = this.dialog.open(ReserveSeats, {
      ...SEAT_DIALOG,
      // Gives the dialog this route, with the match id and the seats in the URL.
      viewContainerRef: this.viewContainerRef,
      // Leaving the route closes it. Otherwise "back" would close it and also navigate below.
      closeOnNavigation: false,
    });
    // Set before the dialog's first render, so it never shows "not found" for a moment.
    dialog.componentRef?.setInput('id', this.id());
    dialog.componentRef?.setInput('seats', this.seats());
    let destroyed = false;
    this.destroyRef.onDestroy(() => {
      destroyed = true;
      dialog.close();
    });
    await firstValueFrom(dialog.afterClosed());
    // Leaving the route closes the dialog too, and must not navigate again.
    if (destroyed) return;
    // Replaces the dialog in the history, so "back" does not open it again.
    void this.router.navigate(['..'], { relativeTo: this.route, replaceUrl: true });
  }
}
