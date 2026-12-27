import { Pipe, PipeTransform } from '@angular/core';

const FULL_DATE = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
} as const;
const TIME = { hour: '2-digit', minute: '2-digit' } as const;

// Angular's DatePipe only takes fixed offsets, which would be wrong during Egyptian summer time.
const formatIn = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', ...options });

const formatters = {
  full: formatIn({ ...FULL_DATE, ...TIME }),
  date: formatIn(FULL_DATE),
  time: formatIn(TIME),
  weekday: formatIn({ weekday: 'short' }),
  day: formatIn({ day: 'numeric' }),
  month: formatIn({ month: 'short' }),
  'month and year': formatIn({ month: 'long', year: 'numeric' }),
};

const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' });

/** The Cairo calendar date of an ISO date and time, as `YYYY-MM-DD`. */
export function cairoDay(iso: string): string {
  return dayFormatter.format(new Date(iso));
}

/** Shows an ISO date and time, or one part of it, in Cairo time, wherever the user is. */
@Pipe({ name: 'cairoDate' })
export class CairoDate implements PipeTransform {
  transform(iso: string, part: keyof typeof formatters = 'full'): string {
    return formatters[part].format(new Date(iso));
  }
}
