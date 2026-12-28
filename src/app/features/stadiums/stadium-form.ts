import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';
import { form, FormField, FormRoot, max, min, TreeValidationResult } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { Stadium } from '@shared/models/stadium.model';
import { countUpTo, requiredText } from '@shared/validators/field-validators';
import { isCountUpTo, MAX_ROWS, MAX_SEATS_PER_ROW } from '@shared/validators/stadium-rules';
import { LoungePreview } from './lounge-preview';
import { FieldError } from '@shared/ui/field-error';

const EMPTY = {
  name: '',
  city: '',
  rows: null as number | null,
  seatsPerRow: null as number | null,
};

@Component({
  selector: 'app-stadium-form',
  imports: [
    FieldError,
    FormField,
    FormRoot,
    LoungePreview,
    MatButton,
    MatFormFieldModule,
    MatInput,
  ],
  templateUrl: './stadium-form.html',
})
export class StadiumForm {
  readonly added = output<Stadium>();

  private readonly stadiumApi = inject(StadiumApi);

  protected readonly maxRows = MAX_ROWS;
  protected readonly maxSeatsPerRow = MAX_SEATS_PER_ROW;
  private readonly model = signal({ ...EMPTY });
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly form = form(
    this.model,
    (path) => {
      requiredText(path.name, 'Enter the name of the stadium.');
      requiredText(path.city, 'Enter the city.');
      const rowsMessage = `Enter a whole number from 1 to ${MAX_ROWS}.`;
      countUpTo(path.rows, MAX_ROWS, rowsMessage);
      min(path.rows, 1, { message: rowsMessage });
      max(path.rows, MAX_ROWS, { message: rowsMessage });
      const seatsMessage = `Enter a whole number from 1 to ${MAX_SEATS_PER_ROW}.`;
      countUpTo(path.seatsPerRow, MAX_SEATS_PER_ROW, seatsMessage);
      min(path.seatsPerRow, 1, { message: seatsMessage });
      max(path.seatsPerRow, MAX_SEATS_PER_ROW, { message: seatsMessage });
    },
    {
      name: 'stadium',
      submission: {
        action: () => this.create(),
        onInvalid: (form) => form().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  /** The size typed so far, once both numbers can be used. */
  protected readonly lounge = computed(() => {
    const { rows, seatsPerRow } = this.model();
    return isCountUpTo(rows, MAX_ROWS) && isCountUpTo(seatsPerRow, MAX_SEATS_PER_ROW)
      ? { rows, seatsPerRow }
      : undefined;
  });

  private async create(): Promise<TreeValidationResult> {
    this.success.set('');
    this.error.set('');
    const { name, city, rows, seatsPerRow } = this.model();
    let stadium: Stadium;
    try {
      stadium = await firstValueFrom(
        // The rules refuse empty numbers, so they are set here.
        this.stadiumApi.create({
          name: name.trim(),
          city: city.trim(),
          rows: rows!,
          seatsPerRow: seatsPerRow!,
        }),
      );
    } catch (e) {
      // Other errors, such as no connection, are shown by the error interceptor.
      const { status, error } = e as HttpErrorResponse;
      if (status === 409) {
        this.form.name().focusBoundControl();
        return [
          {
            kind: 'taken',
            message: 'A stadium with this name already exists.',
            fieldTree: this.form.name,
          },
        ];
      }
      if (status === 400) {
        this.error.set(error?.message ?? 'Please check the details and try again.');
      }
      return undefined;
    }
    // Also forgets that the form was submitted, so the empty fields show no errors.
    this.form().reset({ ...EMPTY });
    this.success.set(`${stadium.name} was added.`);
    this.added.emit(stadium);
    return undefined;
  }
}
