import { inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { StadiumApi } from '@core/api/stadium-api';
import { TeamApi } from '@core/api/team-api';
import { Stadium } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';

export interface MatchChoices {
  teams: Team[];
  stadiums: Stadium[];
}

/** Returns a loader for the choices in the match form, by name. Call it where `inject()` works. */
export function matchChoices(): () => Promise<MatchChoices> {
  const teamApi = inject(TeamApi);
  const stadiumApi = inject(StadiumApi);
  return async () => {
    const [teams, stadiums] = await Promise.all([
      firstValueFrom(teamApi.list()),
      firstValueFrom(stadiumApi.list()),
    ]);
    return { teams: byName(teams), stadiums: byName(stadiums) };
  };
}

function byName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}
