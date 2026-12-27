import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { MatchDetails } from '@shared/models/match.model';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from './match-phase-badge';

/** A match at a glance, linked to its details. Its heading is an `<h3>`, so put it under an `<h2>`. */
@Component({
  selector: 'app-match-card',
  imports: [CairoDate, MatCardModule, MatchPhaseBadge, RouterLink],
  host: { class: 'block' },
  template: `
    <mat-card appearance="outlined" class="h-full">
      <mat-card-content>
        <h3 class="text-lg font-medium">
          <!-- The link's ::after covers the card, so all of it can be clicked. -->
          <a
            [routerLink]="['/matches', match().id]"
            class="after:absolute after:inset-0 hover:underline"
          >
            {{ match().homeTeam.name }}
            <span class="font-normal text-on-surface-variant">vs</span>
            {{ match().awayTeam.name }}
          </a>
        </h3>
        <app-match-phase-badge [match]="match()" />
        <p class="mt-2">
          <time [attr.datetime]="match().kickoff">{{ match().kickoff | cairoDate }}</time>
        </p>
        <p class="text-on-surface-variant">
          {{ match().stadium.name }}, {{ match().stadium.city }}
        </p>
      </mat-card-content>
    </mat-card>
  `,
})
export class MatchCard {
  readonly match = input.required<MatchDetails>();
}
