import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, resource, TemplateRef } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { Auth } from '@core/auth/auth';
import { parseId } from '@shared/parse-id';
import { matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from '@shared/ui/match-phase-badge';
import { SeatMap } from '@shared/ui/seat-map';
import { TeamCrest } from '@shared/ui/team-crest';
import { Icon } from '@shared/ui/icon';
import { SEAT_DIALOG } from './seat-dialog';

@Component({
  selector: 'app-match-page',
  imports: [
    Icon,
    CairoDate,
    MatButton,
    MatDialogModule,
    MatchPhaseBadge,
    MatProgressSpinner,
    RouterLink,
    RouterOutlet,
    SeatMap,
    TeamCrest,
  ],
  templateUrl: './match-page.html',
})
export class MatchPage {
  private readonly matchApi = inject(MatchApi);
  private readonly dialog = inject(MatDialog);

  protected readonly id = input<number | undefined, string | undefined>(undefined, {
    transform: parseId,
  });

  // Some crests are dark, so they need a white background.
  protected readonly crestClass =
    'size-20 rounded-full bg-surface-container-lowest p-3 scheme-light sm:size-32 sm:p-5';

  protected readonly role = inject(Auth).role;
  protected readonly request = resource({
    params: () => this.id(),
    loader: ({ params: id }) => firstValueFrom(this.matchApi.get(id)),
  });
  protected readonly match = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
  /** Loaded apart from the match, so its details still show if this fails. */
  protected readonly seatsRequest = resource({
    params: () => this.match()?.id,
    loader: ({ params: id }) => firstValueFrom(this.matchApi.reservedSeats(id)),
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

  protected showSeats(content: TemplateRef<unknown>): void {
    this.dialog.open(content, SEAT_DIALOG);
  }
}
