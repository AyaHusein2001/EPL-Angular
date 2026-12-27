import { inject } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';

export interface MatchChoices {
  teams: Team[];
  stadiums: Stadium[];
}

/** Returns a loader for the choices in the match form, by name. Call it where `inject()` works. */
export function matchChoices(): () => Observable<MatchChoices> {
  const teamApi = inject(TeamApi);
  const stadiumApi = inject(StadiumApi);
  return () =>
    forkJoin({ teams: teamApi.list(), stadiums: stadiumApi.list() }).pipe(
      map(({ teams, stadiums }) => ({ teams: byName(teams), stadiums: byName(stadiums) })),
    );
}

function byName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}
