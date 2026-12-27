import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { finalize, forkJoin, map } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { MatchInput } from '@shared/models/match.model';
import { MatchForm } from './match-form';

@Component({
  selector: 'app-new-match',
  imports: [MatButton, MatchForm, MatProgressSpinner],
  templateUrl: './new-match.html',
})
export class NewMatch {
  private readonly matchApi = inject(MatchApi);
  private readonly teamApi = inject(TeamApi);
  private readonly stadiumApi = inject(StadiumApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly choices = rxResource({
    stream: () =>
      forkJoin({ teams: this.teamApi.list(), stadiums: this.stadiumApi.list() }).pipe(
        map(({ teams, stadiums }) => ({ teams: byName(teams), stadiums: byName(stadiums) })),
      ),
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected create(match: MatchInput): void {
    this.pending.set(true);
    this.error.set('');
    this.matchApi
      .create(match)
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        // Replacing the form in the history stops "back" from offering to add the match again.
        next: ({ id }) => void this.router.navigate(['/matches', id], { replaceUrl: true }),
        // Other errors, such as no connection, are shown by the error interceptor.
        error: ({ status, error }: HttpErrorResponse) => {
          if (status === 400) {
            this.error.set(error?.message ?? 'Please check the details and try again.');
          }
        },
      });
  }
}

function byName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}
