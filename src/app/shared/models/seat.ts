/** Names a row by its letter. Rows start at 0 here, and at `A` for people. */
export function rowLetter(row: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + row);
}

/** The label stored in reservations, such as `B12`. Both numbers start at 0 here. */
export function seatLabel(row: number, seat: number): string {
  return `${rowLetter(row)}${seat + 1}`;
}

/** Whether a lounge of this size has the seat. The label must be written exactly like `B12`. */
export function isSeatIn(
  label: string,
  { rows, seatsPerRow }: { rows: number; seatsPerRow: number },
): boolean {
  const row = label.charCodeAt(0) - 'A'.charCodeAt(0);
  const seat = Number(label.slice(1)) - 1;
  return (
    row >= 0 && row < rows && seat >= 0 && seat < seatsPerRow && label === seatLabel(row, seat)
  );
}
