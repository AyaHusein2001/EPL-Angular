import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, resource, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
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

  protected readonly choices = resource({ loader: matchChoices() });
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected async create(match: MatchInput): Promise<void> {
    this.pending.set(true);
    this.error.set('');
    let id: number;
    try {
      ({ id } = await firstValueFrom(this.matchApi.create(match)));
    } catch (e) {
      // Other errors, such as no connection, are shown by the error interceptor.
      const { status, error } = e as HttpErrorResponse;
      if (status === 400) {
        this.error.set(error?.message ?? 'Please check the details and try again.');
      }
      return;
    } finally {
      this.pending.set(false);
    }
    // Replacing the form in the history stops "back" from offering to add the match again.
    void this.router.navigate(['/matches', id], { replaceUrl: true });
  }
}
