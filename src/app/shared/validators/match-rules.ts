/*
 * Rules for matches, used by the form and by the API so both always agree.
 * The API runs this file directly in Node, so keep it free of imports.
 */

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/** An ISO 8601 date and time, with a time zone, that is still to come. */
export function isFutureKickoff(value: string, now = Date.now()): boolean {
  return ISO_WITH_ZONE.test(value) && Date.parse(value) > now;
}

/** Whether two names are the same, ignoring case and extra spaces. */
export function isSameName(a: string, b: string): boolean {
  const plain = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
  return plain(a) === plain(b);
}
