import { ValidatorFn } from '@angular/forms';
import { cairoToIso } from '@shared/models/cairo-time';
import { isFutureKickoff, isSameName } from './match-rules';

/**
 * For a time (`HH:mm`) in Cairo, on the date in another control of the group. Recheck it when that
 * one changes. Empty values pass, as in the others here.
 */
export function futureCairoTimeOn(dateName: string): ValidatorFn {
  return ({ value, parent }) => {
    const date = parent?.get(dateName)?.value;
    return !value || !date || isFutureKickoff(cairoToIso(`${date}T${value}`))
      ? null
      : { past: true };
  };
}

/** Refuses the choice made in another control of the group. Recheck it when that one changes. */
export function differentChoice(otherName: string): ValidatorFn {
  return ({ value, parent }) =>
    value && value === parent?.get(otherName)?.value ? { duplicate: true } : null;
}

/** Refuses a name used in other controls of the group. Recheck it when one of them changes. */
export function differentName(...otherNames: string[]): ValidatorFn {
  return ({ value, parent }) =>
    value?.trim() && otherNames.some((name) => isSameName(value, parent?.get(name)?.value ?? ''))
      ? { duplicate: true }
      : null;
}
