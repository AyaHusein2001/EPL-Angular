import { SchemaPath, validate } from '@angular/forms/signals';
import { cairoToIso } from '@shared/models/cairo-time';
import { isEmail, isPastBirthDate, isStrongPassword } from './account-rules';
import { isFutureKickoff, isSameName } from './match-rules';
import { isCountUpTo } from './stadium-rules';

/*
 * Validators for signal forms. They put the rules in `*-rules.ts` into a form, so the form and
 * the API agree. Empty values pass, so that `required` alone reports them.
 */

type Text = SchemaPath<string>;

/** Rejects text made only of spaces. Use with `required`, which allows it. */
export function notBlank(path: Text): void {
  validate(path, ({ value }) => (value() && !value().trim() ? { kind: 'required' } : undefined));
}

export function emailFormat(path: Text): void {
  validate(path, ({ value }) => (!value() || isEmail(value()) ? undefined : { kind: 'email' }));
}

export function strongPassword(path: Text): void {
  validate(path, ({ value }) =>
    !value() || isStrongPassword(value()) ? undefined : { kind: 'weakPassword' },
  );
}

/** The date picker leaves a null when no date is typed. */
export function pastBirthDate(path: SchemaPath<string | null>): void {
  validate(path, ({ value }) =>
    !value() || isPastBirthDate(value() as string) ? undefined : { kind: 'birthDate' },
  );
}

/** Requires the same value as another field. It is checked again when that one changes. */
export function sameAs(path: Text, other: Text): void {
  validate(path, ({ value, valueOf }) =>
    value() === valueOf(other) ? undefined : { kind: 'mismatch' },
  );
}

/** A whole number from 1 up to `max`. It also refuses an empty value, so it needs no `required`. */
export function countUpTo(path: SchemaPath<number | null>, max: number): void {
  validate(path, ({ value }) => (isCountUpTo(value(), max) ? undefined : { kind: 'count' }));
}

/** For a time (`HH:mm`) in Cairo, on the date in another field. */
export function futureCairoTimeOn(time: Text, date: SchemaPath<string | null>): void {
  validate(time, ({ value, valueOf }) => {
    const day = valueOf(date);
    return !value() || !day || isFutureKickoff(cairoToIso(`${day}T${value()}`))
      ? undefined
      : { kind: 'past' };
  });
}

/** Refuses the choice made in another field. */
export function differentChoice(path: SchemaPath<number>, other: SchemaPath<number>): void {
  validate(path, ({ value, valueOf }) =>
    value() && value() === valueOf(other) ? { kind: 'duplicate' } : undefined,
  );
}

/** Refuses a name used in other fields. */
export function differentName(path: Text, ...others: Text[]): void {
  validate(path, ({ value, valueOf }) =>
    value().trim() && others.some((other) => isSameName(value(), valueOf(other)))
      ? { kind: 'duplicate' }
      : undefined,
  );
}

/** An id from a list: 0 means nothing chosen yet, and no record has that id. */
export function chosen(path: SchemaPath<number>): void {
  validate(path, ({ value }) => (value() >= 1 ? undefined : { kind: 'required' }));
}

/** Refuses a date (`YYYY-MM-DD`) before another. Empty values pass. */
export function notBefore(path: SchemaPath<string | null>, earliest: string): void {
  validate(path, ({ value }) => (!value() || value()! >= earliest ? undefined : { kind: 'min' }));
}
