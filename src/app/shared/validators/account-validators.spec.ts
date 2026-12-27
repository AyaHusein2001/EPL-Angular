import { FormControl, FormGroup } from '@angular/forms';
import { GOVERNORATES, isEmail, isPastBirthDate, isStrongPassword } from './account-rules';
import { emailFormat, notBlank, sameAs } from './account-validators';

describe('account rules', () => {
  it('should list the 27 governorates once each', () => {
    expect(new Set(GOVERNORATES).size).toBe(27);
    expect(GOVERNORATES).toHaveLength(27);
  });

  it.each([
    ['nour@example.com', true],
    ['nour.samy+epl@mail.example.com', true],
    ['nour', false],
    ['nour@example', false],
    ['nour@.com', false],
    ['nour@example..com', false],
    ['no ur@example.com', false],
    ['a@b@example.com', false],
  ])('should check the email %s: %s', (value, expected) => {
    expect(isEmail(value)).toBe(expected);
  });

  it.each([
    ['Secret27', true],
    ['Secre27', false],
    ['secret27', false],
    ['SECRET27', false],
    ['SecretSecret', false],
  ])('should check the password %s: %s', (value, expected) => {
    expect(isStrongPassword(value)).toBe(expected);
  });

  it.each([
    ['2000-02-29', true],
    ['2027-01-09', true],
    ['2027-01-10', false],
    ['2027-01-11', false],
    ['2001-02-29', false],
    ['2000-13-01', false],
    ['0200-01-01', false],
    ['01/02/2000', false],
  ])('should check the birth date %s on 10 January 2027 in Cairo: %s', (value, expected) => {
    // Still 9 January in UTC.
    expect(isPastBirthDate(value, new Date('2027-01-09T22:30:00Z'))).toBe(expected);
  });
});

describe('account validators', () => {
  it('should leave empty values to the required validator', () => {
    expect(emailFormat(new FormControl(''))).toBeNull();
    expect(emailFormat(new FormControl('nope'))).toEqual({ email: true });
  });

  it('should reject blank text', () => {
    expect(notBlank(new FormControl('  '))).toEqual({ required: true });
    expect(notBlank(new FormControl(' a '))).toBeNull();
  });

  it('should compare two controls', () => {
    const group = new FormGroup({
      password: new FormControl('a'),
      confirm: new FormControl('b', sameAs('password')),
    });
    group.controls.confirm.updateValueAndValidity();
    expect(group.controls.confirm.errors).toEqual({ mismatch: true });
    group.controls.confirm.setValue('a');
    expect(group.controls.confirm.errors).toBeNull();
  });
});
