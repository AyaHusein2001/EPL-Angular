import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, required } from '@angular/forms/signals';
import { emailFormat, notBlank, sameAs } from './field-validators';

describe('field validators', () => {
  it('should leave empty values to the required validator', () => {
    const f = TestBed.runInInjectionContext(() =>
      form(signal({ email: '' }), (p) => emailFormat(p.email)),
    );
    expect(f.email().errors()).toEqual([]);
    f.email().value.set('nope');
    expect(
      f
        .email()
        .errors()
        .map(({ kind }) => kind),
    ).toEqual(['email']);
  });

  it('should reject blank text, and only that', () => {
    const f = TestBed.runInInjectionContext(() =>
      form(signal({ name: '  ' }), (p) => {
        required(p.name);
        notBlank(p.name);
      }),
    );
    expect(
      f
        .name()
        .errors()
        .map(({ kind }) => kind),
    ).toContain('required');
    f.name().value.set(' a ');
    expect(f.name().errors()).toEqual([]);
  });

  it('should compare two fields, and check again when the other changes', () => {
    const f = TestBed.runInInjectionContext(() =>
      form(signal({ password: 'a', confirm: 'b' }), (p) => sameAs(p.confirm, p.password)),
    );
    expect(
      f
        .confirm()
        .errors()
        .map(({ kind }) => kind),
    ).toEqual(['mismatch']);
    f.password().value.set('b');
    expect(f.confirm().errors()).toEqual([]);
  });
});
