import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { matchesIn, MatchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from '@shared/ui/match-phase-badge';

@Component({
  selector: 'app-my-reservations',
  imports: [CairoDate, MatButton, MatCardModule, MatchPhaseBadge, MatProgressSpinner, RouterLink],
  templateUrl: './my-reservations.html',
})
export class MyReservations {
  private readonly matchApi = inject(MatchApi);
  private readonly reservationApi = inject(ReservationApi);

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
          .map((reservation) => ({ reservation, match })),
      );
    return [
      { title: 'Upcoming', tickets: [...ticketsIn('in progress'), ...ticketsIn('upcoming')] },
      { title: 'Past', tickets: ticketsIn('finished') },
    ].filter(({ tickets }) => tickets.length);
  });
}
