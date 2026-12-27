export interface Reservation {
  id: number;
  ticketNumber: string;
  userId: number;
  matchId: number;
  /** Row letter then seat number, both starting at the first: `A1`, `B12`. */
  seats: string[];
  /** ISO 8601 with a time zone. */
  createdAt: string;
}

/** What a fan sends to reserve seats. */
export type ReservationInput = Pick<Reservation, 'matchId' | 'seats'>;
