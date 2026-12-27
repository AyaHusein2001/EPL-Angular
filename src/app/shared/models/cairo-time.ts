/* Used by the app and by the API, which runs this file directly in Node, so keep it free of imports. */

const offsetFormatter = new Intl.DateTimeFormat('en', {
  timeZone: 'Africa/Cairo',
  timeZoneName: 'longOffset',
});

/** Cairo's UTC offset at a moment, such as `+02:00`. */
function cairoOffset(at: Date): string {
  const parts = offsetFormatter.formatToParts(at);
  return parts.find((part) => part.type === 'timeZoneName')!.value.replace('GMT', '');
}

const localFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** The Cairo wall-clock time (`YYYY-MM-DDTHH:mm`) of an ISO date and time. */
export function isoToCairo(iso: string): string {
  // Swedish dates already have this order: 2027-01-10 20:00.
  return localFormatter.format(new Date(iso)).replace(' ', 'T');
}

/**
 * Adds Cairo's offset to a Cairo wall-clock time (`YYYY-MM-DDTHH:mm`), wherever the user is.
 * Returns an empty string if it is not a date and time.
 */
export function cairoToIso(local: string): string {
  const asUtc = new Date(`${local}:00Z`);
  // The pattern is needed too: browsers read some text that is not a date as one.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || Number.isNaN(asUtc.getTime())) return '';
  // The first offset is a guess that can be wrong near a clock change. It is close enough to
  // find the real moment, which gives the right one.
  const guess = new Date(`${local}:00${cairoOffset(asUtc)}`);
  return `${local}:00${cairoOffset(guess)}`;
}
