import { Pipe, PipeTransform } from '@angular/core';

// Angular's DatePipe only takes fixed offsets, which would be wrong during Egyptian summer time.
const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' });

/** The Cairo calendar date of an ISO date and time, as `YYYY-MM-DD`. */
export function cairoDay(iso: string): string {
  return dayFormatter.format(new Date(iso));
}

/** Shows an ISO date and time in Cairo time, wherever the user is. */
@Pipe({ name: 'cairoDate' })
export class CairoDate implements PipeTransform {
  transform(iso: string): string {
    return formatter.format(new Date(iso));
  }
}
