import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { BACKGROUND_REQUEST } from '@core/interceptors/background-request';
import { Match, MatchDetails, MatchInput } from '@shared/models/match.model';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';
import { StadiumApi } from './stadium-api';
import { TeamApi } from './team-api';

/**
 * Reads join the teams and stadium here, because the API drops JSON Server's relation
 * parameters: they would also expose reservations.
 */
@Service()
export class MatchApi {
  private readonly http = inject(HttpClient);
  private readonly teams = inject(TeamApi);
  private readonly stadiums = inject(StadiumApi);
  private readonly url = `${inject(API_URL)}/matches`;

  /** Every match, in the order the API stores them. */
  list(): Observable<MatchDetails[]> {
    return forkJoin([
      this.http.get<Match[]>(this.url),
      this.teams.list(),
      this.stadiums.list(),
    ]).pipe(
      map(([matches, teams, stadiums]) =>
        matches.map((match) => withDetails(match, teams, stadiums)),
      ),
    );
  }

  /** One match. Fails with the API's 404 when the id is unknown. */
  get(id: number): Observable<MatchDetails> {
    return forkJoin([
      this.http.get<Match>(`${this.url}/${id}`),
      this.teams.list(),
      this.stadiums.list(),
    ]).pipe(map(([match, teams, stadiums]) => withDetails(match, teams, stadiums)));
  }

  /** The labels of the reserved seats, such as `B12`. Use `LiveSeats` to follow them. */
  reservedSeats(id: number, { background = false } = {}): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/${id}/seats`, {
      context: new HttpContext().set(BACKGROUND_REQUEST, background),
    });
  }

  create(match: MatchInput): Observable<Match> {
    return this.http.post<Match>(this.url, match);
  }

  /** Replaces every field of the match, so send them all. */
  update(id: number, match: MatchInput): Observable<Match> {
    return this.http.put<Match>(`${this.url}/${id}`, match);
  }
}

function withDetails(match: Match, teams: Team[], stadiums: Stadium[]): MatchDetails {
  return {
    ...match,
    homeTeam: find(teams, match.homeTeamId, match, 'team'),
    awayTeam: find(teams, match.awayTeamId, match, 'team'),
    stadium: find(stadiums, match.stadiumId, match, 'stadium'),
  };
}

function find<T extends { id: number }>(items: T[], id: number, match: Match, kind: string): T {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Match ${match.id} refers to ${kind} ${id}, which does not exist.`);
  return item;
}
