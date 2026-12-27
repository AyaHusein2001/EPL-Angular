import { Component, input } from '@angular/core';
import { MatchDetails } from '@shared/models/match.model';
import { TeamCrest } from './team-crest';

/** The crests of both teams side by side. Decorative: name the teams next to it. */
@Component({
  selector: 'app-match-crests',
  imports: [TeamCrest],
  host: { class: 'flex items-center gap-4', 'aria-hidden': 'true' },
  template: `
    <app-team-crest [class]="crestClass()" [team]="match().homeTeam" />
    <span class="font-bold text-on-surface-variant">VS</span>
    <app-team-crest [class]="crestClass()" [team]="match().awayTeam" />
  `,
})
export class MatchCrests {
  readonly match = input.required<MatchDetails>();
  /** The size of each crest, as Tailwind classes. */
  readonly crestClass = input('size-14');
}
