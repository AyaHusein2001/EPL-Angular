import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Registration, User } from '@shared/models/user.model';

@Service()
export class RegistrationApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  register(registration: Registration): Observable<User> {
    return this.http.post<User>(`${this.apiUrl}/auth/register`, registration);
  }
}
