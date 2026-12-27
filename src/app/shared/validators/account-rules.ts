/*
 * Rules for personal data, used by the forms and by the API so both always agree.
 * The API runs this file directly in Node, so keep it free of imports.
 */

export const GOVERNORATES: readonly string[] = [
  'Alexandria',
  'Aswan',
  'Asyut',
  'Beheira',
  'Beni Suef',
  'Cairo',
  'Dakahlia',
  'Damietta',
  'Faiyum',
  'Gharbia',
  'Giza',
  'Ismailia',
  'Kafr El Sheikh',
  'Luxor',
  'Matrouh',
  'Minya',
  'Monufia',
  'New Valley',
  'North Sinai',
  'Port Said',
  'Qalyubia',
  'Qena',
  'Red Sea',
  'Sharqia',
  'Sohag',
  'South Sinai',
  'Suez',
];

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim());
}

/** At least 8 characters, with a small letter, a capital letter and a number. */
export function isStrongPassword(value: string): boolean {
  return value.length >= 8 && /\p{Ll}/u.test(value) && /\p{Lu}/u.test(value) && /\d/.test(value);
}

/** A real date written as `YYYY-MM-DD`. */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Dates such as 30 February are either invalid or roll over to another day.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** A real calendar date (`YYYY-MM-DD`) from 1900 up to yesterday in Cairo. */
export function isPastBirthDate(value: string, now = new Date()): boolean {
  if (!isCalendarDate(value)) return false;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(now);
  return value >= '1900-01-01' && value < today;
}
