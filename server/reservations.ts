import { randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';
import { canCancel, matchesOverlap, matchPhase } from '../src/app/shared/models/match-schedule.ts';
import type { Reservation } from '../src/app/shared/models/reservation.model.ts';
import { isSeatIn } from '../src/app/shared/models/seat.ts';
import { currentUser } from './auth.ts';
import type { Database } from './db.model.ts';
import { refuse, reservedSeats } from './matches.ts';

/** The parts of the database that reservations need. */
export interface ReservationStore {
  all(): Pick<Database, 'matches' | 'stadiums' | 'reservations'>;
  /** An id that was never used before, not even by a cancelled reservation. */
  nextId(): number;
  add(reservation: Reservation): void;
  remove(id: number): void;
}

/**
 * Reserves seats for the signed-in fan: all of them or none. Use after checking that the user is a
 * fan. Keep it free of `await`: nothing else may run between checking the seats and saving them.
 */
export function createReservation(store: ReservationStore): RequestHandler {
  return (req, res) => {
    const { matchId, seats }: Record<string, unknown> = req.body ?? {};
    const { matches, stadiums, reservations } = store.all();
    const userId = currentUser(res).id;

    const match = matches.find(({ id }) => id === matchId);
    const stadium = stadiums.find(({ id }) => id === match?.stadiumId);
    if (!match || !stadium) {
      refuse(res, 400, 'matchId must be an existing match.');
      return;
    }
    if (!isTextList(seats) || !seats.length) {
      refuse(res, 400, 'seats must be a list of one or more seats, such as B12.');
      return;
    }
    if (!seats.every((seat) => isSeatIn(seat, stadium))) {
      refuse(res, 400, 'Every seat must be in the VIP lounge of this stadium.');
      return;
    }
    if (new Set(seats).size !== seats.length) {
      refuse(res, 400, 'Each seat can be listed only once.');
      return;
    }
    if (matchPhase(match) !== 'upcoming') {
      refuse(res, 409, 'This match has started, so seats can no longer be reserved.');
      return;
    }
    const reserved = new Set(reservedSeats(reservations, match.id));
    const takenSeats = seats.filter((seat) => reserved.has(seat));
    if (takenSeats.length) {
      refuse(res, 409, `Already reserved: ${takenSeats.join(', ')}.`, { takenSeats });
      return;
    }
    // More seats for the same match are fine.
    const clash = reservations.find(
      (reservation) =>
        reservation.userId === userId &&
        reservation.matchId !== match.id &&
        matches.some((other) => other.id === reservation.matchId && matchesOverlap(match, other)),
    );
    if (clash) {
      refuse(res, 409, 'You have reserved seats for another match at the same time.', {
        conflictingReservation: clash,
      });
      return;
    }

    const reservation: Reservation = {
      id: store.nextId(),
      ticketNumber: newTicketNumber(reservations),
      userId,
      matchId: match.id,
      seats: [...seats],
      createdAt: new Date().toISOString(),
    };
    store.add(reservation);
    res.status(201).json(reservation);
  };
}

/** Cancels a whole reservation, which frees its seats. Use after checking that the user is a fan. */
export function cancelReservation(store: ReservationStore): RequestHandler {
  return (req, res) => {
    const { matches, reservations } = store.all();
    // Same answer for "not yours" and "does not exist", so ids cannot be probed.
    const reservation = reservations.find(
      ({ id, userId }) => String(id) === req.params['id'] && userId === currentUser(res).id,
    );
    if (!reservation) {
      refuse(res, 404, 'Not found.');
      return;
    }
    const match = matches.find(({ id }) => id === reservation.matchId);
    if (!match || !canCancel(match)) {
      refuse(res, 409, 'Reservations can be cancelled only up to 72 hours before kick-off.');
      return;
    }
    store.remove(reservation.id);
    res.status(204).end();
  };
}

/** Random, so nobody can guess another ticket or see how many were sold. */
function newTicketNumber(reservations: Reservation[]): string {
  let ticketNumber: string;
  do {
    ticketNumber = `EPL-${randomBytes(5).toString('hex').toUpperCase()}`;
  } while (reservations.some((reservation) => reservation.ticketNumber === ticketNumber));
  return ticketNumber;
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
