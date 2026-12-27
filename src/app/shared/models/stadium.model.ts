export interface Stadium {
  id: number;
  name: string;
  city: string;
  /** Rows in the rectangular VIP lounge. */
  rows: number;
  seatsPerRow: number;
}
