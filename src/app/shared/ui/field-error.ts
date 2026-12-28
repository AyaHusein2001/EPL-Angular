import { Component, computed, input } from '@angular/core';
import { ReadonlyFieldState } from '@angular/forms/signals';

/**
 * The message of a field's first error, for use inside `<mat-error>`, which decides when to show
 * it. The messages are written where the rules are, in the form's schema.
 */
@Component({
  selector: 'app-field-error',
  template: `{{ message() }}`,
})
export class FieldError {
  readonly field = input.required<ReadonlyFieldState<unknown>>();

  protected readonly message = computed(
    () =>
      this.field()
        .errors()
        .find((error) => error.message)?.message,
  );
}
