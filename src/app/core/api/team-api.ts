import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Team } from '@shared/models/team.model';

@Service()
export class TeamApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  async list(): Promise<Team[]> {
    return (await firstValueFrom(this.http.get<Team[]>(`${this.apiUrl}/teams`))) ?? [];
  }
}
