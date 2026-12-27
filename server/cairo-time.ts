import { cairoToIso } from '../src/app/shared/models/cairo-time.ts';

const ZONE = 'Africa/Cairo';

/** The Cairo calendar date `days` after `from`, as `YYYY-MM-DD`. */
function cairoDay(from: Date, days: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(from);
  const day = new Date(`${today}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** ISO 8601 date and time for a Cairo wall-clock time (`HH:mm`) `days` after `from`. */
export function cairoDateTime(from: Date, days: number, time: string): string {
  return cairoToIso(`${cairoDay(from, days)}T${time}`);
}
