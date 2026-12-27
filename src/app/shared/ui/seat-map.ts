import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { rowLetter, seatLabel } from '@shared/models/seat';

type SeatStatus = 'vacant' | 'reserved' | 'selected';

const BOX_CLASSES: Record<SeatStatus, string> = {
  vacant: 'border-outline bg-surface text-on-surface',
  reserved: 'border-dashed border-outline bg-surface-container text-on-surface-variant',
  selected: 'border-primary bg-primary text-on-primary',
};

interface Position {
  row: number;
  seat: number;
}

/**
 * Draws a VIP lounge, to look at or to select seats in. Seats are labels such as `B12`.
 * It is one tab stop: the arrow keys, Home and End move between seats; Space and Enter select.
 */
@Component({
  selector: 'app-seat-map',
  imports: [NgTemplateOutlet],
  templateUrl: './seat-map.html',
  host: {
    class: 'block min-w-0',
    '(click)': 'toggleAt($event)',
    '(keydown)': 'handleKey($event)',
    '(focusin)': 'follow($event)',
  },
})
export class SeatMap {
  readonly rows = input.required<number>();
  readonly seatsPerRow = input.required<number>();
  readonly reserved = input<readonly string[]>([]);
  readonly selected = model<readonly string[]>([]);
  readonly viewOnly = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  // The template's `status` is untyped, so any key is accepted.
  protected readonly boxClasses: Record<string, string> = BOX_CLASSES;
  protected readonly legend = computed<SeatStatus[]>(() =>
    this.viewOnly() ? ['vacant', 'reserved'] : ['vacant', 'reserved', 'selected'],
  );
  protected readonly seatNumbers = computed(() =>
    range(this.seatsPerRow()).map((seat) => seat + 1),
  );
  protected readonly lounge = computed(() => {
    const reserved = new Set(this.reserved());
    const selected = new Set(this.viewOnly() ? [] : this.selected());
    return range(this.rows()).map((row) => ({
      letter: rowLetter(row),
      seats: range(this.seatsPerRow()).map((seat) => {
        const label = seatLabel(row, seat);
        // Reserved wins, in case a selected seat has just been taken by someone else.
        const status: SeatStatus = reserved.has(label)
          ? 'reserved'
          : selected.has(label)
            ? 'selected'
            : 'vacant';
        return { label, status, number: seat + 1 };
      }),
    }));
  });

  private readonly lastFocused = signal<Position>({ row: 0, seat: 0 });
  /** The one seat that Tab reaches. Stays inside the lounge if its size changes. */
  private readonly current = computed<Position>(() => ({
    row: Math.min(this.lastFocused().row, this.rows() - 1),
    seat: Math.min(this.lastFocused().seat, this.seatsPerRow() - 1),
  }));
  protected readonly currentLabel = computed(() =>
    seatLabel(this.current().row, this.current().seat),
  );

  protected follow(event: Event): void {
    const position = this.positionOf(event);
    if (position) this.lastFocused.set(position);
  }

  protected toggleAt(event: Event): void {
    const position = this.positionOf(event);
    if (!position || this.viewOnly()) return;
    const label = seatLabel(position.row, position.seat);
    if (this.reserved().includes(label)) return;
    this.selected.update((labels) =>
      labels.includes(label) ? labels.filter((other) => other !== label) : [...labels, label],
    );
  }

  protected handleKey(event: KeyboardEvent): void {
    // Leaves shortcuts such as Alt+Left (back) to the browser.
    if (!this.positionOf(event) || event.altKey || event.metaKey) return;
    if (event.key === ' ' || event.key === 'Enter') {
      // Space would also scroll the page. Holding the key must not flip the seat back and forth.
      event.preventDefault();
      if (!event.repeat) this.toggleAt(event);
      return;
    }
    const target = this.targetOf(event);
    if (!target) return;
    event.preventDefault();
    this.host.nativeElement
      .querySelector<HTMLElement>(`[data-row="${target.row}"][data-seat="${target.seat}"]`)
      ?.focus();
  }

  /** Where a key leads from the current seat. Stops at the edges. */
  private targetOf({ key, ctrlKey }: KeyboardEvent): Position | undefined {
    const { row, seat } = this.current();
    const lastRow = this.rows() - 1;
    const lastSeat = this.seatsPerRow() - 1;
    switch (key) {
      case 'ArrowLeft':
        return { row, seat: Math.max(seat - 1, 0) };
      case 'ArrowRight':
        return { row, seat: Math.min(seat + 1, lastSeat) };
      case 'ArrowUp':
        return { row: Math.max(row - 1, 0), seat };
      case 'ArrowDown':
        return { row: Math.min(row + 1, lastRow), seat };
      case 'Home':
        return { row: ctrlKey ? 0 : row, seat: 0 };
      case 'End':
        return { row: ctrlKey ? lastRow : row, seat: lastSeat };
      default:
        return undefined;
    }
  }

  private positionOf({ target }: Event): Position | undefined {
    const seat = target instanceof Element ? target.closest<HTMLElement>('[data-seat]') : null;
    return seat
      ? { row: Number(seat.dataset['row']), seat: Number(seat.dataset['seat']) }
      : undefined;
  }
}

function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}
