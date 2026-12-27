import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { isEmail, isPastBirthDate, isStrongPassword } from './account-rules';

/** Rejects text made only of spaces. Use with `Validators.required`, which allows it. */
export const notBlank: ValidatorFn = ({ value }) =>
  value && !value.trim() ? { required: true } : null;

export const emailFormat = rule('email', isEmail);
export const strongPassword = rule('weakPassword', isStrongPassword);
export const pastBirthDate = rule('birthDate', isPastBirthDate);

/** Requires the same value as another control in the group. Recheck it when that one changes. */
export function sameAs(otherName: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    control.value === control.parent?.get(otherName)?.value ? null : { mismatch: true };
}

/** Empty values pass, so that `required` alone reports them. */
function rule(error: string, isValid: (value: string) => boolean): ValidatorFn {
  return ({ value }) => (!value || isValid(value) ? null : { [error]: true });
}
