import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { MatchInput } from '@shared/models/match.model';
import { matchChoices } from './match-choices';
import { MatchForm } from './match-form';

@Component({
  selector: 'app-new-match',
  imports: [MatButton, MatchForm, MatProgressSpinner],
  templateUrl: './new-match.html',
})
export class NewMatch {
  private readonly matchApi = inject(MatchApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly choices = rxResource({ stream: matchChoices() });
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
