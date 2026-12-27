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
