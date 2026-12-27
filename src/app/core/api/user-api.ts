import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { User } from '@shared/models/user.model';

/** User accounts, for administrators. The API refuses everyone else. */
@Service()
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/users`;

  list(): Observable<User[]> {
    return this.http.get<User[]>(this.url);
  }

  /** Lets a pending user log in with the role they asked for. */
  approve(id: number): Observable<User> {
    return this.http.post<User>(`${this.url}/${id}/approval`, null);
  }

  /** Removes the account and frees its seats in upcoming matches. */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
