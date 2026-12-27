import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { filter, finalize, forkJoin, switchMap, tap } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { canCancel, matchesIn, MatchPhase } from '@shared/models/match-schedule';
import { MatchDetails } from '@shared/models/match.model';
import { Reservation } from '@shared/models/reservation.model';
import { CairoDate } from '@shared/pipes/cairo-date';
import { ConfirmDialog, ConfirmDialogData } from '@shared/ui/confirm-dialog';
import { MatchCrests } from '@shared/ui/match-crests';
import { MatchPhaseBadge } from '@shared/ui/match-phase-badge';
import { TicketPaper } from './ticket-paper';

interface Ticket {
  reservation: Reservation;
  match: MatchDetails;
}

@Component({
  selector: 'app-my-reservations',
  imports: [
    MatchCrests,
    CairoDate,
    MatButton,
    MatchPhaseBadge,
    MatProgressSpinner,
    RouterLink,
    TicketPaper,
  ],
  templateUrl: './my-reservations.html',
})
export class MyReservations {
  private readonly matchApi = inject(MatchApi);
  private readonly reservationApi = inject(ReservationApi);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');

  protected readonly request = rxResource({
    stream: () =>
      forkJoin({ matches: this.matchApi.list(), reservations: this.reservationApi.list() }),
  });
  /** Undefined until loaded. A match that is being played is not past: its ticket is in use. */
  protected readonly sections = computed(() => {
    if (!this.request.hasValue()) return undefined;
    const { matches, reservations } = this.request.value();
    const now = Date.now();
    const ticketsIn = (phase: MatchPhase) =>
      matchesIn(phase, matches, now).flatMap((match) =>
        reservations
          .filter(({ matchId }) => matchId === match.id)
          .map((reservation) => ({ reservation, match, canCancel: canCancel(match, now) })),
      );
    return [
      {
        title: 'Upcoming',
        past: false,
        tickets: [...ticketsIn('in progress'), ...ticketsIn('upcoming')],
      },
      { title: 'Past', past: true, tickets: ticketsIn('finished') },
    ].filter(({ tickets }) => tickets.length);
  });
  /** The reservation being cancelled, if any. */
  protected readonly cancellingId = signal<number | undefined>(undefined);
  protected readonly error = signal('');

  protected cancel({ reservation, match }: Ticket): void {
    // The button keeps its focus while disabled, so it can still be clicked.
    if (this.cancellingId() !== undefined) return;
    this.error.set('');
    const { id, seats, ticketNumber } = reservation;
    const teams = `${match.homeTeam.name} vs ${match.awayTeam.name}`;
    const data: ConfirmDialogData = {
      title: 'Cancel this reservation?',
      message:
        `${teams}, ${seats.length === 1 ? 'seat' : 'seats'} ${seats.join(', ')}. ` +
        'The whole reservation is cancelled, and other fans can then reserve these seats.',
      confirmLabel: 'Cancel reservation',
      cancelLabel: 'Keep reservation',
    };
    this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true),
        tap(() => this.cancellingId.set(id)),
        switchMap(() => this.reservationApi.cancel(id)),
        finalize(() => this.cancellingId.set(undefined)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.refresh();
          this.snackBar.open(`Reservation ${ticketNumber} was cancelled.`, 'Close', {
            duration: 8000,
          });
        },
        // Other errors, such as no connection, are shown by the error interceptor.
        error: ({ status, error }: HttpErrorResponse) => {
          if (status !== 404 && status !== 409) return;
          this.error.set(
            status === 409 && error?.message
              ? error.message
              : 'This reservation no longer exists. It may already be cancelled.',
          );
          this.refresh();
        },
      });
  }

  /** The cards disappear while loading, so this moves the focus somewhere that stays. */
  protected refresh(): void {
    this.request.reload();
    this.title().nativeElement.focus();
  }
}
