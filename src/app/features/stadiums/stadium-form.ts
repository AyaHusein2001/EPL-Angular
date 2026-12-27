import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroupDirective,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { finalize } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { Stadium } from '@shared/models/stadium.model';
import { notBlank } from '@shared/validators/account-validators';
import { isCountUpTo, MAX_ROWS, MAX_SEATS_PER_ROW } from '@shared/validators/stadium-rules';
import { LoungePreview } from './lounge-preview';

const REQUIRED_TEXT = [Validators.required, notBlank];

/** Also refuses an empty value, so it does not need `required`. */
function countUpTo(max: number): ValidatorFn {
  return ({ value }) => (isCountUpTo(value, max) ? null : { count: true });
}

@Component({
  selector: 'app-stadium-form',
  imports: [LoungePreview, MatButton, MatFormFieldModule, MatInput, ReactiveFormsModule],
  templateUrl: './stadium-form.html',
})
export class StadiumForm {
  readonly added = output<Stadium>();

  private readonly stadiumApi = inject(StadiumApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly formDirective = viewChild.required(FormGroupDirective);

  protected readonly maxRows = MAX_ROWS;
  protected readonly maxSeatsPerRow = MAX_SEATS_PER_ROW;
  protected readonly form = inject(FormBuilder).group({
    name: this.text(),
    city: this.text(),
    rows: [null as number | null, countUpTo(MAX_ROWS)],
    seatsPerRow: [null as number | null, countUpTo(MAX_SEATS_PER_ROW)],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** The size typed so far, once both numbers can be used. */
  protected readonly lounge = computed(() => {
    const { rows, seatsPerRow } = this.values();
    return isCountUpTo(rows, MAX_ROWS) && isCountUpTo(seatsPerRow, MAX_SEATS_PER_ROW)
      ? { rows, seatsPerRow }
      : undefined;
  });

  protected submit(): void {
    if (this.pending()) return;
    this.success.set('');
    this.error.set('');
    const { name, city, rows, seatsPerRow } = this.form.getRawValue();
    if (this.form.invalid || rows === null || seatsPerRow === null) {
      this.focusField('.ng-invalid[formControlName]');
      return;
    }

    this.pending.set(true);
    this.stadiumApi
      .create({ name: name.trim(), city: city.trim(), rows, seatsPerRow })
      .pipe(
        finalize(() => this.pending.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (stadium) => {
          // Also forgets that the form was submitted, so the empty fields show no errors.
          this.formDirective().resetForm();
          this.success.set(`${stadium.name} was added.`);
          this.added.emit(stadium);
        },
        error: (error: HttpErrorResponse) => this.showError(error),
      });
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private showError({ status, error }: HttpErrorResponse): void {
    if (status === 409) {
      this.form.controls.name.setErrors({ taken: true });
      this.focusField('[formControlName=name]');
    } else if (status === 400) {
      this.error.set(error?.message ?? 'Please check the details and try again.');
    }
  }

  private text() {
    return inject(FormBuilder).nonNullable.control('', REQUIRED_TEXT);
  }

  /** Focuses the first field that matches. */
  private focusField(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }
}
