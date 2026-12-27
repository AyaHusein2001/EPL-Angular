import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, forkJoin, switchMap } from 'rxjs';
import { LiveSeats, SeatUpdate } from '@core/api/live-seats';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { matchesOverlap, matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { SeatMap } from '@shared/ui/seat-map';
import { matchIdFromUrl } from './match-id';

/** Lets a fan choose seats. Nothing is reserved until the payment page. */
@Component({
  selector: 'app-reserve-seats',
  imports: [CairoDate, MatButton, MatProgressSpinner, RouterLink, SeatMap],
  templateUrl: './reserve-seats.html',
})
export class ReserveSeats {
  private readonly matchApi = inject(MatchApi);
  private readonly reservationApi = inject(ReservationApi);
  private readonly liveSeats = inject(LiveSeats);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  private readonly id = matchIdFromUrl();

  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) =>
      forkJoin({
        // All of them, to find when the fan's other matches are.
        matches: this.matchApi.list(),
        reservations: this.reservationApi.list(),
        reservedSeats: this.matchApi.reservedSeats(id),
      }),
  });
  private readonly loaded = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
  protected readonly match = computed(() =>
    this.loaded()?.matches.find(({ id }) => id === this.id()),
  );
  /** A 404 is not a failure: it means that the match does not exist. */
  protected readonly failed = computed(() => {
    const error = this.request.error();
    return !!error && !(error instanceof HttpErrorResponse && error.status === 404);
  });
  /** As first loaded, then as `LiveSeats` reports. Redraws the map only for a real change. */
  protected readonly reservedSeats = linkedSignal<readonly string[]>(
    () => this.loaded()?.reservedSeats ?? [],
    { equal: (a, b) => a.join() === b.join() },
  );
  protected readonly started = computed(() => {
    const match = this.match();
    return !!match && matchPhase(match) !== 'upcoming';
  });
  /** The fan's reservations for other matches at the same time. The API refuses these too. */
  protected readonly clashes = computed(() => {
    const { matches = [], reservations = [] } = this.loaded() ?? {};
    const match = this.match();
    if (!match) return [];
    return reservations.flatMap((reservation) => {
      const other = matches.find(({ id }) => id === reservation.matchId);
      return other && other.id !== match.id && matchesOverlap(match, other)
        ? [{ reservation, match: other }]
        : [];
    });
  });

  /** Starts empty again when the match changes. */
  protected readonly selected = linkedSignal<number | undefined, readonly string[]>({
    source: this.id,
    computation: () => [],
  });
  /** In the order of the lounge, with B9 before B10. */
  protected readonly selectedInOrder = computed(() =>
    [...this.selected()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })),
  );

  /** The match whose map is on screen, if any. */
  private readonly watchedId = computed(() =>
    this.started() || this.clashes().length ? undefined : this.match()?.id,
  );
  /** True while updates fail. The map stays, but may be out of date. */
  protected readonly outdated = signal(false);

  constructor() {
    toObservable(this.watchedId)
      .pipe(
        switchMap((id) => {
          this.outdated.set(false);
          return id === undefined ? EMPTY : this.liveSeats.watch(id);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((seats) => this.update(seats));
  }

  private update(seats: SeatUpdate): void {
    this.outdated.set(!seats);
    if (!seats) return;
    this.reservedSeats.set(seats);

    const taken = this.selectedInOrder().filter((seat) => seats.includes(seat));
    if (!taken.length) return;
    this.selected.update((selected) => selected.filter((seat) => !taken.includes(seat)));
    this.snackBar.open(
      `No longer vacant, so removed from your selection: ${taken.join(', ')}.`,
      'Close',
      { duration: 10_000, politeness: 'assertive' },
    );
  }

  protected continueToPayment(): void {
    // In the URL, so the seats survive a refresh of the payment page.
    void this.router.navigate(['/matches', this.id(), 'payment'], {
      queryParams: { seats: this.selectedInOrder().join(',') },
    });
  }
}
