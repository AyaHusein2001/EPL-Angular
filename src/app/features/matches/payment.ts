import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatchApi } from '@core/api/match-api';
import { ReservationApi } from '@core/api/reservation-api';
import { idFromUrl } from '@shared/id-from-url';
import { matchPhase } from '@shared/models/match-schedule';
import { CairoDate } from '@shared/pipes/cairo-date';
import { MatchCrests } from '@shared/ui/match-crests';
import { seatsFromUrl, seatsToUrl } from './seats-in-url';

const CARD_NUMBER = /^\s*\d{4}([ -]?\d{4}){3}\s*$/;
const PIN = /^\d{4}$/;

/**
 * Pretends to take a payment, then reserves the seats. The card details are only checked for their
 * format: never send, store or log them.
 */
@Component({
  selector: 'app-payment',
  imports: [
    MatchCrests,
    CairoDate,
    MatButton,
    MatFormFieldModule,
    MatInput,
    MatProgressSpinner,
    ReactiveFormsModule,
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
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly id = idFromUrl();
  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly request = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.matchApi.get(id),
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

  protected readonly form = inject(NonNullableFormBuilder).group({
    cardNumber: ['', [Validators.required, Validators.pattern(CARD_NUMBER)]],
    pin: ['', [Validators.required, Validators.pattern(PIN)]],
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');

  protected pay(matchId: number): void {
    // A double click, or Enter while the button is disabled, must not reserve twice.
    if (this.pending()) return;
    if (this.form.invalid) {
      this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid')?.focus();
      return;
    }
    this.pending.set(true);
    this.error.set('');
    this.reservationApi
      .create({ matchId, seats: this.seats() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        // Stays pending, because opening the next page takes a moment. Replacing this page in the
        // history stops "back" from offering to pay again.
        next: ({ id }) => void this.router.navigate(['/reservations', id], { replaceUrl: true }),
        error: (error: HttpErrorResponse) => this.handle(error, matchId),
      });
  }

  /** Other errors, such as no connection, are shown by the error interceptor. */
  private handle({ status, error }: HttpErrorResponse, matchId: number): void {
    if (status === 409) {
      // The seat map explains what changed: seats taken, a clashing match or a started one.
      this.snackBar.open(error?.message ?? 'These seats can no longer be reserved.', 'Close', {
        duration: 10_000,
        politeness: 'assertive',
      });
      void this.router.navigate(['/matches', matchId, 'reserve'], {
        queryParams: this.seatsQuery(),
        replaceUrl: true,
      });
      return;
    }
    this.pending.set(false);
    if (status === 400) {
      this.error.set(error?.message ?? 'Please check the details and try again.');
    }
  }
}
