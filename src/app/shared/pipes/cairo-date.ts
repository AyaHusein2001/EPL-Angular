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

/** Shows an ISO date and time in Cairo time, wherever the user is. */
@Pipe({ name: 'cairoDate' })
export class CairoDate implements PipeTransform {
  transform(iso: string): string {
    return formatter.format(new Date(iso));
  }
}
