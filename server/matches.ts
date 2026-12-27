import type { RequestHandler } from 'express';
import type { Match } from '../src/app/shared/models/match.model.ts';
import { isCalendarDate } from '../src/app/shared/validators/account-rules.ts';
import { isFutureKickoff, isSameName } from '../src/app/shared/validators/match-rules.ts';
import type { Database } from './db.model.ts';

/** The parts of the database that matches need. */
export interface MatchStore {
  all(): Pick<Database, 'matches' | 'teams' | 'stadiums'>;
  add(match: Match): void;
}

/** Use after checking that the user is a manager. */
export function createMatch(store: MatchStore): RequestHandler {
  return (req, res) => {
    const body: Record<string, unknown> = req.body ?? {};
    const problem = matchProblem(body, store);
    if (problem) {
      res.status(400).json({ message: problem });
      return;
    }

    // Fields are copied one by one, so a client cannot set its own id or add other fields.
    const [linesman1, linesman2] = body['linesmen'] as string[];
    const match: Match = {
      id: Math.max(0, ...store.all().matches.map(({ id }) => id)) + 1,
      homeTeamId: body['homeTeamId'] as number,
      awayTeamId: body['awayTeamId'] as number,
      stadiumId: body['stadiumId'] as number,
      kickoff: body['kickoff'] as string,
      mainReferee: (body['mainReferee'] as string).trim(),
      linesmen: [linesman1.trim(), linesman2.trim()],
    };
    store.add(match);
    res.status(201).json(match);
  };
}

function matchProblem(body: Record<string, unknown>, store: MatchStore): string | undefined {
  const { teams, stadiums } = store.all();
  const exists = (items: { id: number }[], id: unknown) => items.some((item) => item.id === id);
  const { homeTeamId, awayTeamId, stadiumId, kickoff, mainReferee, linesmen } = body;

  if (!exists(teams, homeTeamId)) return 'homeTeamId must be an existing team.';
  if (!exists(teams, awayTeamId)) return 'awayTeamId must be an existing team.';
  if (homeTeamId === awayTeamId) return 'The home and away teams must be different.';
  if (!exists(stadiums, stadiumId)) return 'stadiumId must be an existing stadium.';
  // A date such as 30 February would otherwise be read as another day.
  if (
    typeof kickoff !== 'string' ||
    !isCalendarDate(kickoff.slice(0, 10)) ||
    !isFutureKickoff(kickoff)
  ) {
    return 'kickoff must be a future date and time with a time zone.';
  }
  if (!isName(mainReferee)) return 'mainReferee is required.';
  if (!Array.isArray(linesmen) || linesmen.length !== 2 || !linesmen.every(isName)) {
    return 'linesmen must be two names.';
  }
  const [first, second] = linesmen;
  if (
    isSameName(mainReferee, first) ||
    isSameName(mainReferee, second) ||
    isSameName(first, second)
  ) {
    return 'The referee and the two linesmen must be three different people.';
  }
  return undefined;
}

function isName(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}
