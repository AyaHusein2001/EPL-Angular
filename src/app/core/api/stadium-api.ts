import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Stadium, StadiumInput } from '@shared/models/stadium.model';

@Service()
export class StadiumApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/stadiums`;

  list(): Observable<Stadium[]> {
    return this.http.get<Stadium[]>(this.url);
  }

  create(stadium: StadiumInput): Observable<Stadium> {
    return this.http.post<Stadium>(this.url, stadium);
  }
}
