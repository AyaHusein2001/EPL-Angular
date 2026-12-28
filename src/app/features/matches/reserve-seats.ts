import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, firstValueFrom, switchMap } from 'rxjs';
import { LiveSeats, SeatUpdate } from '@core/api/live-seats';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { parseId } from '@shared/parse-id';
import { matchesOverlap, matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { SeatMap } from '@shared/ui/seat-map';
import { inLoungeOrder, seatsFromUrl, seatsToUrl } from './seats-in-url';

/** Lets a fan choose seats, in a dialog. Nothing is reserved until the payment page. */
@Component({
  selector: 'app-reserve-seats',
  imports: [CairoDate, MatButton, MatDialogModule, MatProgressSpinner, RouterLink, SeatMap],
  templateUrl: './reserve-seats.html',
})
export class ReserveSeats {
  private readonly matchApi = inject(MatchApi);
  private readonly reservationApi = inject(ReservationApi);
  private readonly liveSeats = inject(LiveSeats);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly id = input<number | undefined, string | undefined>(undefined, {
    transform: parseId,
  });
  /** The seats to select, as in `?seats=B7,B8`. A dialog is not routed, so `ReserveDialog` hands them on. */
  protected readonly seats = input<string>();

  protected readonly request = resource({
    params: () => this.id(),
    loader: async ({ params: id }) => {
      const [matches, reservations, reservedSeats] = await Promise.all([
        // All of them, to find when the fan's other matches are.
        firstValueFrom(this.matchApi.list()),
        firstValueFrom(this.reservationApi.list()),
        firstValueFrom(this.matchApi.reservedSeats(id)),
      ]);
      return { matches, reservations, reservedSeats };
    },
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

  protected readonly selected = signal<readonly string[]>([]);
  protected readonly selectedInOrder = computed(() => inLoungeOrder(this.selected()));

  /** The match whose map is on screen, if any. */
  private readonly watchedId = computed(() =>
    this.started() || this.clashes().length ? undefined : this.match()?.id,
  );
  protected readonly choosing = computed(() => this.watchedId() !== undefined);
  /** True while updates fail. The map stays, but may be out of date. */
  protected readonly outdated = signal(false);

  constructor() {
    toObservable(this.watchedId)
      .pipe(
        switchMap((id) => {
          this.outdated.set(false);
          this.restoreSelection();
          return id === undefined ? EMPTY : this.liveSeats.watch(id);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((seats) => this.update(seats));
  }

  /** Selects the seats in the URL, after coming back from the payment page. */
  private restoreSelection(): void {
    const match = this.match();
    const seats = match ? seatsFromUrl(this.seats(), match.stadium) : [];
    // Going back after paying: the fan has these already, so nobody took them.
    const own = (this.loaded()?.reservations ?? [])
      .filter(({ matchId }) => matchId === match?.id)
      .flatMap((reservation) => reservation.seats);
    this.selected.set(seats.filter((seat) => !own.includes(seat)));
    // Some may have been taken in the meantime.
    this.update(this.reservedSeats());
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

  protected async continueToPayment(): Promise<void> {
    const matchUrl = ['/matches', this.id()];
    const queryParams = seatsToUrl(this.selectedInOrder());
    // First into the dialog's own URL, so "back" returns to the same selection.
    await this.router.navigate([...matchUrl, 'reserve'], { queryParams, replaceUrl: true });
    await this.router.navigate([...matchUrl, 'payment'], { queryParams });
  }
}
