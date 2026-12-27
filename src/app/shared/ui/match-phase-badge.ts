import { Component, computed, input } from '@angular/core';
import { matchPhase } from '@shared/models/match-schedule';
import { Match } from '@shared/models/match.model';

/** Labels a match that is running or finished. Shows nothing for an upcoming one. */
@Component({
  selector: 'app-match-phase-badge',
  template: `
    @if (phase() !== 'upcoming') {
      <p
        class="mt-2 w-fit rounded-full bg-secondary-container px-3 py-0.5 text-sm text-on-secondary-container first-letter:uppercase"
      >
        {{ phase() }}
      </p>
    }
  `,
})
export class MatchPhaseBadge {
  readonly match = input.required<Match>();

  protected readonly phase = computed(() => matchPhase(this.match()));
}
