import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { MatchApi } from '@core/api/match-api';
import { Auth } from '@core/auth/auth';
import { matchesIn } from '@shared/models/match-schedule';
import { MatchCard } from '@shared/ui/match-card';

const MATCHES_SHOWN = 6;

@Component({
  selector: 'app-home',
  imports: [MatButton, MatchCard, MatProgressSpinner, RouterLink],
  templateUrl: './home.html',
})
export class Home {
  private readonly matchApi = inject(MatchApi);

  protected readonly isLoggedIn = inject(Auth).isLoggedIn;
  protected readonly matches = rxResource({ stream: () => this.matchApi.list() });
  protected readonly nextMatches = computed(() =>
    this.matches.hasValue()
      ? matchesIn('upcoming', this.matches.value()).slice(0, MATCHES_SHOWN)
      : [],
  );
}
