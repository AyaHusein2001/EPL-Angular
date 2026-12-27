import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { Auth } from '@core/auth/auth';
import { matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from '@shared/ui/match-phase-badge';

@Component({
  selector: 'app-match-page',
  imports: [CairoDate, MatButton, MatchPhaseBadge, MatProgressSpinner, RouterLink],
  templateUrl: './match-page.html',
})
export class MatchPage {
  private readonly matchApi = inject(MatchApi);

  /** The id in the URL, or undefined if it cannot be one. Then nothing is requested. */
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => {
        const id = params.get('id') ?? '';
        return /^[1-9]\d*$/.test(id) ? Number(id) : undefined;
      }),
    ),
    { requireSync: true },
  );

  protected readonly role = inject(Auth).role;
  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.matchApi.get(id),
  });
  protected readonly match = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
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
