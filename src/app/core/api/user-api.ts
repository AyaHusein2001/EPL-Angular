import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { ProfileInput, User } from '@shared/models/user.model';

/** User accounts. Administrators manage all of them; everyone reads and updates their own. */
@Service()
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_URL)}/users`;

  async list(): Promise<User[]> {
    return (await firstValueFrom(this.http.get<User[]>(this.url))) ?? [];
  }

  get(id: number): Promise<User> {
    return firstValueFrom(this.http.get<User>(`${this.url}/${id}`));
  }

  /** Saves the user's own personal data. Without `newPassword`, the password stays the same. */
  update(id: number, profile: ProfileInput): Promise<User> {
    return firstValueFrom(this.http.put<User>(`${this.url}/${id}`, profile));
  }

  /** Saves the user's own photo, as a `data:` address. */
  setPhoto(id: number, photo: string): Promise<User> {
    return firstValueFrom(this.http.put<User>(`${this.url}/${id}/photo`, { photo }));
  }

  removePhoto(id: number): Promise<User> {
    return firstValueFrom(this.http.delete<User>(`${this.url}/${id}/photo`));
  }

  /** Lets a pending user log in with the role they asked for. */
  approve(id: number): Promise<User> {
    return firstValueFrom(this.http.post<User>(`${this.url}/${id}/approval`, null));
  }

  /** Removes the account and frees its seats in upcoming matches. */
  async remove(id: number): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.url}/${id}`));
  }
}
