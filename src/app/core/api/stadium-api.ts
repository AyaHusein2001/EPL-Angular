import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Stadium, StadiumInput } from '@shared/models/stadium.model';

@Service()
export class StadiumApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/stadiums`;

  async list(): Promise<Stadium[]> {
    return (await firstValueFrom(this.http.get<Stadium[]>(this.url))) ?? [];
  }

  create(stadium: StadiumInput): Promise<Stadium> {
    return firstValueFrom(this.http.post<Stadium>(this.url, stadium));
  }
}
