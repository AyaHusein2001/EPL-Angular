import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { parseId } from '@shared/parse-id';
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

  protected readonly id = input<number | undefined, string | undefined>(undefined, {
    transform: parseId,
  });

  protected readonly request = resource({
    params: () => this.id(),
    loader: async ({ params: id }) => {
      const reservation = await firstValueFrom(this.reservationApi.get(id));
      const match = await firstValueFrom(this.matchApi.get(reservation.matchId));
      return { reservation, match };
    },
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
