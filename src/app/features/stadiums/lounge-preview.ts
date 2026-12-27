import { Component, computed, input } from '@angular/core';

/** A small picture of a VIP lounge. The page says the same in words, so it is hidden from screen readers. */
@Component({
  selector: 'app-lounge-preview',
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <div
      class="grid gap-0.5"
      [style.grid-template-columns]="'repeat(' + seatsPerRow() + ', minmax(0, 1rem))'"
    >
      @for (seat of seats(); track seat) {
        <span class="aspect-square rounded-xs bg-primary"></span>
      }
    </div>
  `,
})
export class LoungePreview {
  readonly rows = input.required<number>();
  readonly seatsPerRow = input.required<number>();

  protected readonly seats = computed(() =>
    Array.from({ length: this.rows() * this.seatsPerRow() }, (_, index) => index),
  );
}
