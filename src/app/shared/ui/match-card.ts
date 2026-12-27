import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { matchPhase } from '@shared/models/match-schedule';
import { MatchDetails } from '@shared/models/match.model';
import { CairoDate } from '@shared/pipes/cairo-date';

/** A match at a glance. Its heading is an `<h3>`, so put it under an `<h2>`. */
@Component({
  selector: 'app-match-card',
  imports: [CairoDate, MatCardModule],
  host: { class: 'block' },
  template: `
    <mat-card appearance="outlined" class="h-full">
      <mat-card-content>
        <h3 class="text-lg font-medium">
          {{ match().homeTeam.name }}
          <span class="font-normal text-on-surface-variant">vs</span>
          {{ match().awayTeam.name }}
        </h3>
        @if (phase() !== 'upcoming') {
          <p
            class="mt-2 w-fit rounded-full bg-secondary-container px-3 py-0.5 text-sm text-on-secondary-container first-letter:uppercase"
          >
            {{ phase() }}
          </p>
        }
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

  protected readonly phase = computed(() => matchPhase(this.match()));
}
