import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Reservation, ReservationInput } from '@shared/models/reservation.model';

@Service()
export class ReservationApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/reservations`;

  /** The signed-in fan's own reservations. Fans only. */
  async list(): Promise<Reservation[]> {
    return (await firstValueFrom(this.http.get<Reservation[]>(this.url))) ?? [];
  }

  /** One of the fan's own reservations. Fails with 404 for anyone else's. */
  get(id: number): Promise<Reservation> {
    return firstValueFrom(this.http.get<Reservation>(`${this.url}/${id}`));
  }

  /** Reserves all the seats or none. Fails with 409 when they can no longer be reserved. */
  create(reservation: ReservationInput): Promise<Reservation> {
    return firstValueFrom(this.http.post<Reservation>(this.url, reservation));
  }

  /** Cancels the whole reservation. Fails with 409 when it is too close to kick-off. */
  async cancel(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.url}/${id}`));
  }
}
