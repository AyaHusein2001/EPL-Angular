import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, resource, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { HasUnsavedChanges } from '@core/guards/unsaved-changes';
import { parseId } from '@shared/parse-id';
import { matchPhase } from '@shared/models/match-schedule';
import { MatchInput } from '@shared/models/match.model';
import { matchChoices } from './match-choices';
import { MatchForm } from './match-form';

@Component({
  selector: 'app-edit-match',
  imports: [MatButton, MatchForm, MatProgressSpinner, RouterLink],
  templateUrl: './edit-match.html',
  host: { '(window:beforeunload)': 'warnBeforeClosing($event)' },
})
export class EditMatch implements HasUnsavedChanges {
  private readonly matchApi = inject(MatchApi);
  private readonly router = inject(Router);
  private readonly loadChoices = matchChoices();
  private readonly matchForm = viewChild(MatchForm);

  protected readonly id = input<number | undefined, string | undefined>(undefined, {
    transform: parseId,
  });
  protected readonly request = resource({
    params: () => this.id(),
    loader: async ({ params: id }) => {
      const [match, reservedSeats, choices] = await Promise.all([
        firstValueFrom(this.matchApi.get(id)),
        firstValueFrom(this.matchApi.reservedSeats(id)),
        this.loadChoices(),
      ]);
      return { match, reservedSeats, choices };
    },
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
    return !this.saved && !!this.matchForm()?.form().dirty();
  }

  /** The browser shows its own question when the tab is closed or refreshed. */
  protected warnBeforeClosing(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  protected async update(id: number, match: MatchInput): Promise<void> {
    this.pending.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.matchApi.update(id, match));
    } catch (e) {
      // Other errors, such as no connection, are shown by the error interceptor.
      const { status, error } = e as HttpErrorResponse;
      if ([400, 404, 409].includes(status)) {
        this.error.set(error?.message ?? 'Please check the details and try again.');
      }
      return;
    } finally {
      this.pending.set(false);
    }
    this.saved = true;
    void this.router.navigate(['/matches', id], { replaceUrl: true });
  }
}
