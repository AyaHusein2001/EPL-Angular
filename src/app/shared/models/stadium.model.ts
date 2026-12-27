export interface Stadium {
  id: number;
  name: string;
  city: string;
  /** Rows in the rectangular VIP lounge. */
  rows: number;
  seatsPerRow: number;
}

/** What a manager sends to add a stadium. */
export type StadiumInput = Omit<Stadium, 'id'>;
