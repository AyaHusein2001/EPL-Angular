import { ParamMap, Params } from '@angular/router';
import { isSeatIn } from '@shared/models/seat';
import { Stadium } from '@shared/models/stadium.model';

/*
 * The seat map and the payment page pass the chosen seats in the URL, as `?seats=B7,B8`, so they
 * survive a refresh and the browser's Back button.
 */

export function seatsToUrl(seats: readonly string[]): Params {
  return { seats: seats.join(',') };
}

/** Drops anything that is not a seat of this lounge, because anyone can edit a URL. */
export function seatsFromUrl(params: ParamMap, lounge: Stadium): string[] {
  const seats = (params.get('seats') ?? '').split(',').filter((seat) => isSeatIn(seat, lounge));
  return inLoungeOrder([...new Set(seats)]);
}

/** By row, then number, with B9 before B10. */
export function inLoungeOrder(seats: readonly string[]): string[] {
  return [...seats].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
