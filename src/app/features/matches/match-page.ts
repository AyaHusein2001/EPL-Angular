import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { MatchApi } from '@core/api/match-api';
import { Auth } from '@core/auth/auth';
import { matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from '@shared/ui/match-phase-badge';
import { SeatMap } from '@shared/ui/seat-map';
import { matchIdFromUrl } from './match-id';

@Component({
  selector: 'app-match-page',
  imports: [CairoDate, MatButton, MatchPhaseBadge, MatProgressSpinner, RouterLink, SeatMap],
  templateUrl: './match-page.html',
})
export class MatchPage {
  private readonly matchApi = inject(MatchApi);

  private readonly id = matchIdFromUrl();

  protected readonly role = inject(Auth).role;
  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.matchApi.get(id),
  });
  protected readonly match = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
  /** Loaded apart from the match, so its details still show if this fails. */
  protected readonly seatsRequest = rxResource({
    params: () => this.match()?.id,
    stream: ({ params: id }) => this.matchApi.reservedSeats(id),
  });
  protected readonly seats = computed(() => {
    const match = this.match();
    if (!match || !this.seatsRequest.hasValue()) return undefined;
    const reserved = this.seatsRequest.value();
    const total = match.stadium.rows * match.stadium.seatsPerRow;
    return { reserved, vacantCount: total - reserved.length };
  });
  protected readonly phase = computed(() => {
    const match = this.match();
    return match && matchPhase(match);
  });
  protected readonly notFound = computed(() => {
    const error = this.request.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });
  protected readonly heading = computed(() => {
    const match = this.match();
    if (match) return `${match.homeTeam.name} vs ${match.awayTeam.name}`;
    return this.notFound() ? 'Match not found' : 'Match details';
  });
}
