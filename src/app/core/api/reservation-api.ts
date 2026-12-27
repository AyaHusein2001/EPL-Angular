import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Reservation } from '@shared/models/reservation.model';

@Service()
export class ReservationApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/reservations`;

  /** The signed-in fan's own reservations. Fans only. */
  list(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(this.url);
  }
}
