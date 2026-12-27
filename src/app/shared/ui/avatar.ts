import { Component, computed, input } from '@angular/core';
import { User } from '@shared/models/user.model';

/** A user's photo, or their initials. Decorative: show the name next to it. Set the size on the host. */
@Component({
  selector: 'app-avatar',
  host: {
    class:
      'inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-tertiary-container font-bold text-on-tertiary-container',
    'aria-hidden': 'true',
  },
  template: `
    @if (user().photo; as photo) {
      <img class="size-full object-cover" alt="" [src]="photo" />
    } @else {
      {{ initials() }}
    }
  `,
})
export class Avatar {
  readonly user = input.required<Pick<User, 'firstName' | 'lastName' | 'photo'>>();

  protected readonly initials = computed(() => {
    const { firstName, lastName } = this.user();
    return [firstName, lastName].map((name) => [...name][0] ?? '').join('');
  });
}
