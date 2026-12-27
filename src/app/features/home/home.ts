import { Component, computed, inject, resource } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { Auth } from '@core/auth/auth';
import { matchesIn } from '@shared/models/match-schedule';
import { MatchRow } from '@shared/ui/match-row';
import { Icon } from '@shared/ui/icon';

const MATCHES_SHOWN = 6;

@Component({
  selector: 'app-home',
  imports: [Icon, MatButton, MatchRow, MatProgressSpinner, RouterLink],
  templateUrl: './home.html',
})
export class Home {
  private readonly matchApi = inject(MatchApi);

  protected readonly isLoggedIn = inject(Auth).isLoggedIn;
  protected readonly matches = resource({ loader: () => firstValueFrom(this.matchApi.list()) });
  protected readonly nextMatches = computed(() =>
    this.matches.hasValue()
      ? matchesIn('upcoming', this.matches.value()).slice(0, MATCHES_SHOWN)
      : [],
  );
}
