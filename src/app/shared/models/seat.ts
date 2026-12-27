/** Names a row by its letter. Rows start at 0 here, and at `A` for people. */
export function rowLetter(row: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + row);
}

/** The label stored in reservations, such as `B12`. Both numbers start at 0 here. */
export function seatLabel(row: number, seat: number): string {
  return `${rowLetter(row)}${seat + 1}`;
}
