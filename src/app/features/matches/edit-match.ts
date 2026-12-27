import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { HasUnsavedChanges } from '@core/guards/unsaved-changes';
import { matchPhase } from '@shared/models/match-schedule';
import { MatchInput } from '@shared/models/match.model';
import { matchChoices } from './match-choices';
import { MatchForm } from './match-form';
import { matchIdFromUrl } from './match-id';

@Component({
  selector: 'app-edit-match',
  imports: [MatButton, MatchForm, MatProgressSpinner, RouterLink],
  templateUrl: './edit-match.html',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class EditMatch implements HasUnsavedChanges {
  private readonly matchApi = inject(MatchApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadChoices = matchChoices();
  private readonly form = viewChild(MatchForm);

  protected readonly id = matchIdFromUrl();
  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      forkJoin({
        match: this.matchApi.get(id),
        reservedSeats: this.matchApi.reservedSeats(id),
        choices: this.loadChoices(),
      }),
  });
  protected readonly data = computed(() => {
    if (!this.request.hasValue()) return undefined;
    const data = this.request.value();
    return { ...data, finished: matchPhase(data.match) === 'finished' };
  });
  protected readonly notFound = computed(() => {
    const error = this.request.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  private saved = false;

  hasUnsavedChanges(): boolean {
    return !this.saved && !!this.form()?.hasChanges();
  }

  /** The browser shows its own question when the tab is closed or refreshed. */
  protected warnBeforeClosing(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  protected update(id: number, match: MatchInput): void {
    this.pending.set(true);
    this.error.set('');
    this.matchApi
      .update(id, match)
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.saved = true;
          void this.router.navigate(['/matches', id], { replaceUrl: true });
        },
        // Other errors, such as no connection, are shown by the error interceptor.
        error: ({ status, error }: HttpErrorResponse) => {
          if ([400, 404, 409].includes(status)) {
            this.error.set(error?.message ?? 'Please check the details and try again.');
          }
        },
      });
  }
}
