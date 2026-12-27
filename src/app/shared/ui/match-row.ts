import { Component, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { MatchDetails } from '@shared/models/match.model';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchPhaseBadge } from './match-phase-badge';
import { TeamCrest } from './team-crest';

/**
 * A match as one line of a fixture list: date, teams, place and a button to its details.
 * Every part has a fixed place, so a list of them is easy to scan. Stacks on small screens.
 */
@Component({
  selector: 'app-match-row',
  imports: [CairoDate, MatButton, MatchPhaseBadge, RouterLink, TeamCrest],
  host: {
    class:
      'grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 rounded-2xl border border-on-surface/10 bg-on-surface/5 p-4 transition-colors hover:border-primary/50 hover:bg-on-surface/10 lg:grid-cols-[auto_1fr_14rem_auto] lg:gap-x-6 lg:py-3',
  },
  template: `
    <!-- The time below also has the date, for screen readers. -->
    <div
      class="w-16 rounded-xl bg-primary-container py-1.5 text-center text-on-primary-container"
      aria-hidden="true"
    >
      <p class="text-xs uppercase">{{ match().kickoff | cairoDate: 'weekday' }}</p>
      <p class="text-2xl leading-7 font-bold">{{ match().kickoff | cairoDate: 'day' }}</p>
      <p class="text-xs uppercase">{{ match().kickoff | cairoDate: 'month' }}</p>
    </div>

    <div
      class="order-last col-span-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3 font-medium lg:order-none lg:col-span-1 lg:text-lg"
    >
      <p class="flex flex-col items-center gap-2 text-center sm:flex-row-reverse sm:text-right">
        <app-team-crest [class]="crestClass" [team]="match().homeTeam" />
        {{ match().homeTeam.name }}
      </p>
      <p class="text-sm font-bold text-on-surface-variant">VS</p>
      <p class="flex flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
        <app-team-crest [class]="crestClass" [team]="match().awayTeam" />
        {{ match().awayTeam.name }}
      </p>
    </div>

    <div>
      <p class="text-lg font-bold">
        <time [attr.datetime]="match().kickoff"
          ><span class="sr-only">{{ match().kickoff | cairoDate: 'date' }}, </span
          >{{ match().kickoff | cairoDate: 'time' }}</time
        >
      </p>
      <p class="text-sm text-on-surface-variant">
        {{ match().stadium.name }}, {{ match().stadium.city }}
      </p>
      <app-match-phase-badge [match]="match()" />
    </div>

    <a
      matButton="tonal"
      class="order-last col-span-2 lg:order-none lg:col-span-1"
      [routerLink]="['/matches', match().id]"
      [attr.aria-label]="'View match: ' + match().homeTeam.name + ' vs ' + match().awayTeam.name"
      >View match</a
    >
  `,
})
export class MatchRow {
  readonly match = input.required<MatchDetails>();

  // Some crests are dark, so they need a white background.
  protected readonly crestClass =
    'size-12 rounded-full bg-surface-container-lowest p-1.5 scheme-light';
}
