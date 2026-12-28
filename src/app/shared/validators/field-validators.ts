import { required, SchemaPath, validate } from '@angular/forms/signals';
import { cairoToIso } from '@shared/models/cairo-time';
import { isEmail, isPastBirthDate, isStrongPassword } from './account-rules';
import { isFutureKickoff, isSameName } from './match-rules';
import { isCountUpTo } from './stadium-rules';

/*
 * Validators for signal forms. They put the rules in `*-rules.ts` into a form, so the form and
 * the API agree. Empty values pass, so that `required` alone reports them.
 * Each one takes the message to show, so the form never needs to pick text by error kind.
 */

type Text = SchemaPath<string>;

/** Text that is neither empty nor only spaces. */
export function requiredText(path: Text, message: string): void {
  required(path, { message });
  validate(path, ({ value }) =>
    value() && !value().trim() ? { kind: 'required', message } : undefined,
  );
}

export function emailFormat(path: Text, message: string): void {
  validate(path, ({ value }) =>
    !value() || isEmail(value()) ? undefined : { kind: 'email', message },
  );
}

export function strongPassword(path: Text, message: string): void {
  validate(path, ({ value }) =>
    !value() || isStrongPassword(value()) ? undefined : { kind: 'weakPassword', message },
  );
}

/** The date picker leaves a null when no date is typed. */
export function pastBirthDate(path: SchemaPath<string | null>, message: string): void {
  validate(path, ({ value }) =>
    !value() || isPastBirthDate(value() as string) ? undefined : { kind: 'birthDate', message },
  );
}

/** Requires the same value as another field. It is checked again when that one changes. */
export function sameAs(path: Text, other: Text, message: string): void {
  validate(path, ({ value, valueOf }) =>
    value() === valueOf(other) ? undefined : { kind: 'mismatch', message },
  );
}

/** A whole number from 1 up to `max`. It also refuses an empty value, so it needs no `required`. */
export function countUpTo(path: SchemaPath<number | null>, max: number, message: string): void {
  validate(path, ({ value }) =>
    isCountUpTo(value(), max) ? undefined : { kind: 'count', message },
  );
}

/** For a time (`HH:mm`) in Cairo, on the date in another field. */
export function futureCairoTimeOn(
  time: Text,
  date: SchemaPath<string | null>,
  message: string,
): void {
  validate(time, ({ value, valueOf }) => {
    const day = valueOf(date);
    return !value() || !day || isFutureKickoff(cairoToIso(`${day}T${value()}`))
      ? undefined
      : { kind: 'past', message };
  });
}

/** Refuses the choice made in another field. */
export function differentChoice(
  path: SchemaPath<number>,
  other: SchemaPath<number>,
  message: string,
): void {
  validate(path, ({ value, valueOf }) =>
    value() && value() === valueOf(other) ? { kind: 'duplicate', message } : undefined,
  );
}

/** Refuses a name used in other fields. */
export function differentName(path: Text, message: string, ...others: Text[]): void {
  validate(path, ({ value, valueOf }) =>
    value().trim() && others.some((other) => isSameName(value(), valueOf(other)))
      ? { kind: 'duplicate', message }
      : undefined,
  );
}

/** An id from a list: 0 means nothing chosen yet, and no record has that id. */
export function chosen(path: SchemaPath<number>, message: string): void {
  validate(path, ({ value }) => (value() >= 1 ? undefined : { kind: 'required', message }));
}

/** Refuses a date (`YYYY-MM-DD`) before another. Empty values pass. */
export function notBefore(
  path: SchemaPath<string | null>,
  earliest: string,
  message: string,
): void {
  validate(path, ({ value }) =>
    !value() || value()! >= earliest ? undefined : { kind: 'min', message },
  );
}
