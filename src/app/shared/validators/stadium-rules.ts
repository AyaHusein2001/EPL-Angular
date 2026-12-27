/*
 * Rules for stadiums, used by the form and by the API so both always agree.
 * The API runs this file directly in Node, so keep it free of imports.
 */

/** The largest VIP lounge that stays readable on a screen. */
export const MAX_ROWS = 20;
export const MAX_SEATS_PER_ROW = 30;

/** A whole number from 1 up to `max`. */
export function isCountUpTo(value: unknown, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;
}
