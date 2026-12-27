const ZONE = 'Africa/Cairo';

/** The Cairo calendar date `days` after `from`, as `YYYY-MM-DD`. */
function cairoDay(from: Date, days: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(from);
  const day = new Date(`${today}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** Cairo's UTC offset at a moment, such as `+02:00`. */
function cairoOffset(at: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: ZONE,
    timeZoneName: 'longOffset',
  }).formatToParts(at);
  return parts.find((part) => part.type === 'timeZoneName')!.value.replace('GMT', '');
}

/** ISO 8601 date and time for a Cairo wall-clock time (`HH:mm`) `days` after `from`. */
export function cairoDateTime(from: Date, days: number, time: string): string {
  const local = `${cairoDay(from, days)}T${time}:00`;
  // Clocks change at midnight, so for daytime kick-offs the offset at the same UTC time is right.
  return local + cairoOffset(new Date(`${local}Z`));
}
