import { ValidatorFn } from '@angular/forms';
import { cairoToIso } from '@shared/models/cairo-time';
import { isFutureKickoff, isSameName } from './match-rules';

/** For a `datetime-local` field that holds Cairo time. Empty values pass, as in the others here. */
export const futureCairoTime: ValidatorFn = ({ value }) =>
  !value || isFutureKickoff(cairoToIso(value)) ? null : { past: true };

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
