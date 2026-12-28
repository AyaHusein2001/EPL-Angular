import { DOCUMENT, inject, Service } from '@angular/core';
import {
  catchError,
  distinctUntilChanged,
  EMPTY,
  exhaustMap,
  from,
  fromEvent,
  map,
  Observable,
  of,
  startWith,
  switchMap,
  timeout,
  timer,
} from 'rxjs';
import { MatchApi } from './match-api';

/** Leaves room for a slow answer: a change must be on screen within 5 seconds. */
const POLL_MS = 3000;
/** Gives up on a request that hangs, so the next one can start. */
const TIMEOUT_MS = 10_000;

/** The labels of the reserved seats, or undefined if they could not be read this time. */
export type SeatUpdate = readonly string[] | undefined;

/**
 * Follows the reserved seats of a match. It polls, because JSON Server cannot push updates.
 * Pages know only `watch`, so this can change to WebSockets without them.
 */
@Service()
export class LiveSeats {
  private readonly matchApi = inject(MatchApi);
  private readonly document = inject(DOCUMENT);

  /**
   * Starts a few seconds from now, for a page that has just read the seats. Never fails: it keeps
   * trying. Pauses while the tab is hidden, and reads at once when it is shown again.
   */
  watch(matchId: number): Observable<SeatUpdate> {
    return fromEvent(this.document, 'visibilitychange').pipe(
      startWith(null),
      map(() => this.document.visibilityState === 'visible'),
      distinctUntilChanged(),
      switchMap((visible, index) =>
        visible
          ? // Waits for a slow answer instead of asking again.
            timer(index === 0 ? POLL_MS : 0, POLL_MS).pipe(exhaustMap(() => this.read(matchId)))
          : EMPTY,
      ),
    );
  }

  private read(matchId: number): Observable<SeatUpdate> {
    return from(this.matchApi.reservedSeats(matchId, { background: true })).pipe(
      timeout(TIMEOUT_MS),
      catchError(() => of(undefined)),
    );
  }
}
