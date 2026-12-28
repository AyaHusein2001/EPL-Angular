import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  pattern,
  required,
  TreeValidationResult,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { parseId } from '@shared/parse-id';
import { matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchCrests } from '@shared/ui/match-crests';
import { seatsFromUrl, seatsToUrl } from './seats-in-url';
import { FieldError } from '@shared/ui/field-error';

const CARD_NUMBER = /^\s*\d{4}([ -]?\d{4}){3}\s*$/;
const PIN = /^\d{4}$/;

/**
 * Pretends to take a payment, then reserves the seats. The card details are only checked for their
 * format: never send, store or log them.
 */
@Component({
  selector: 'app-payment',
  imports: [
    FieldError,
    MatchCrests,
    CairoDate,
    FormField,
    FormRoot,
    MatButton,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    RouterLink,
  ],
  templateUrl: './payment.html',
})
export class Payment {
  private readonly matchApi = inject(MatchApi);
  private readonly reservationApi = inject(ReservationApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly id = input<number | undefined, string | undefined>(undefined, {
    transform: parseId,
  });
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly request = resource({
    params: () => this.id(),
    loader: ({ params: id }) => firstValueFrom(this.matchApi.get(id)),
  });
  protected readonly match = computed(() =>
    this.request.hasValue() ? this.request.value() : undefined,
  );
  protected readonly started = computed(() => {
    const match = this.match();
    return !!match && matchPhase(match) !== 'upcoming';
  });
  protected readonly notFound = computed(() => {
    const error = this.request.error();
    return this.id() === undefined || (error instanceof HttpErrorResponse && error.status === 404);
  });
  protected readonly seats = computed(() => {
    const match = this.match();
    return match ? seatsFromUrl(this.query(), match.stadium) : [];
  });
  /** Brings the fan back to the map with the same seats selected. */
  protected readonly seatsQuery = computed(() => seatsToUrl(this.seats()));

  private readonly model = signal({ cardNumber: '', pin: '' });
  protected readonly error = signal('');
  protected readonly form = form(
    this.model,
    (path) => {
      const cardMessage = 'Enter a card number of 16 digits.';
      const pinMessage = 'Enter a PIN of 4 digits.';
      required(path.cardNumber, { message: cardMessage });
      pattern(path.cardNumber, CARD_NUMBER, { message: cardMessage });
      maxLength(path.cardNumber, 25, { message: cardMessage });
      required(path.pin, { message: pinMessage });
      pattern(path.pin, PIN, { message: pinMessage });
      maxLength(path.pin, 4, { message: pinMessage });
    },
    {
      name: 'payment',
      submission: {
        action: () => this.pay(),
        onInvalid: (form) => form().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );

  /** Stays busy until the next page opens, so a double click cannot reserve twice. */
  private async pay(): Promise<TreeValidationResult> {
    const matchId = this.match()?.id;
    if (matchId === undefined) return undefined;
    this.error.set('');
    let id: number;
    try {
      ({ id } = await firstValueFrom(this.reservationApi.create({ matchId, seats: this.seats() })));
    } catch (e) {
      await this.handle(e as HttpErrorResponse, matchId);
      return undefined;
    }
    // Replacing this page in the history stops "back" from offering to pay again.
    await this.router.navigate(['/reservations', id], { replaceUrl: true });
    return undefined;
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private async handle({ status, error }: HttpErrorResponse, matchId: number): Promise<void> {
    if (status === 409) {
      // The seat map explains what changed: seats taken, a clashing match or a started one.
      this.snackBar.open(error?.message ?? 'These seats can no longer be reserved.', 'Close', {
        duration: 10_000,
        politeness: 'assertive',
      });
      await this.router.navigate(['/matches', matchId, 'reserve'], {
        queryParams: this.seatsQuery(),
        replaceUrl: true,
      });
      return;
    }
    if (status === 400) {
      this.error.set(error?.message ?? 'Please check the details and try again.');
    }
  }
}
