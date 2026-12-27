import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { idFromUrl } from '@shared/id-from-url';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchCrests } from '@shared/ui/match-crests';
import { TicketPaper } from './ticket-paper';

/** Shows the ticket after a payment. It has its own URL, so a refresh does not pay again. */
@Component({
  selector: 'app-confirmation',
  imports: [MatchCrests, CairoDate, MatButton, MatProgressSpinner, RouterLink, TicketPaper],
  templateUrl: './confirmation.html',
})
export class Confirmation {
  private readonly reservationApi = inject(ReservationApi);
  private readonly matchApi = inject(MatchApi);

  private readonly id = idFromUrl();

  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      this.reservationApi
        .get(id)
        .pipe(
          switchMap((reservation) =>
            this.matchApi.get(reservation.matchId).pipe(map((match) => ({ reservation, match }))),
          ),
        ),
  });
  protected readonly ticket = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
  protected readonly notFound = computed(() => {
    const error = this.request.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });
  protected readonly heading = computed(() => {
    if (this.ticket()) return 'Reservation confirmed';
    return this.notFound() ? 'Reservation not found' : 'Your reservation';
  });
}
