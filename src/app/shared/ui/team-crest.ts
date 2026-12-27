import { Component, computed, input, linkedSignal } from '@angular/core';
import { crestPath } from '@shared/models/team-crest';
import { Team } from '@shared/models/team.model';

/** A team's crest. Decorative, so always show the team's name as well. Set the size on the host. */
@Component({
  selector: 'app-team-crest',
  host: { class: 'inline-block shrink-0', 'aria-hidden': 'true' },
  template: `
    @if (missing()) {
      <svg class="size-full text-outline" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z" />
      </svg>
    } @else {
      <img class="size-full object-contain" alt="" [src]="path()" (error)="missing.set(true)" />
    }
  `,
})
export class TeamCrest {
  readonly team = input.required<Team>();

  protected readonly path = computed(() => crestPath(this.team().name));
  /** Tries again when the team changes. */
  protected readonly missing = linkedSignal({ source: this.path, computation: () => false });
}
