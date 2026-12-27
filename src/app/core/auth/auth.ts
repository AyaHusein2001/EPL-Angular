import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { User } from '@shared/models/user.model';
import { clearSession, restoreSession, saveSession, Session, SessionUser } from './session';

export const LOGIN_URL = '/auth/login';

interface LoginResponse {
  token: string;
  user: User;
}

/** Owns the session. Read it from the signals here; nothing else should touch the storage. */
@Service()
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = inject(API_URL);

  private readonly session = signal<Session | null>(restoreSession());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly role = computed(() => this.user()?.role ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  /** For the HTTP interceptor. */
  readonly token = computed(() => this.session()?.token ?? null);

  login(username: string, password: string): Observable<SessionUser> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, { username, password }).pipe(
      map((response) => {
        const session = saveSession(response);
        this.session.set(session);
        return session.user;
      }),
    );
  }

  /** Shows a changed name or photo at once. Call it after the user saves their profile. */
  updateUser(user: User): void {
    const session = this.session();
    if (session?.user.id !== user.id) return;
    this.session.set(saveSession({ token: session.token, user }));
  }

  logout(): void {
    this.endSession();
    void this.router.navigateByUrl('/');
  }

  /** Ends the session and opens the login page, which can then return to the current page. */
  requireLogin(): void {
    this.endSession();
    // During a navigation, return to where the user was going, not where they were.
    const returnUrl = String(this.router.currentNavigation()?.finalUrl ?? this.router.url);
    if (returnUrl.startsWith(LOGIN_URL)) return;
    void this.router.navigate([LOGIN_URL], { queryParams: { returnUrl } });
  }

  private endSession(): void {
    clearSession();
    this.session.set(null);
  }
}
