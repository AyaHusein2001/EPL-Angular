import type { Stadium } from './stadium.model';
import type { Team } from './team.model';

export interface Match {
  id: number;
  homeTeamId: number;
  awayTeamId: number;
  stadiumId: number;
  /** ISO 8601 with a time zone. Show it with the `cairoDate` pipe. */
  kickoff: string;
  mainReferee: string;
  linesmen: [string, string];
}

/** What a manager sends to create or replace a match. */
export type MatchInput = Omit<Match, 'id'>;

/** A match together with the records its ids point to. */
export interface MatchDetails extends Match {
  homeTeam: Team;
  awayTeam: Team;
  stadium: Stadium;
}
