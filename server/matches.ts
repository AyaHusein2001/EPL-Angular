import type { RequestHandler, Response } from 'express';
import { matchPhase } from '../src/app/shared/models/match-schedule.ts';
import type { Match, MatchInput } from '../src/app/shared/models/match.model.ts';
import type { Reservation } from '../src/app/shared/models/reservation.model.ts';
import { isCalendarDate } from '../src/app/shared/validators/account-rules.ts';
import { isFutureKickoff, isSameName } from '../src/app/shared/validators/match-rules.ts';
import type { Database } from './db.model.ts';

/** The parts of the database that matches need. */
export interface MatchStore {
  all(): Pick<Database, 'matches' | 'teams' | 'stadiums' | 'reservations'>;
  add(match: Match): void;
  /** Replaces the match with the same id. */
  update(match: Match): void;
}

/** Use after checking that the user is a manager. */
export function createMatch(store: MatchStore): RequestHandler {
  return (req, res) => {
    const body: Record<string, unknown> = req.body ?? {};
    const problem = matchProblem(body, store);
    if (problem) {
      refuse(res, 400, problem);
      return;
    }
    const id = Math.max(0, ...store.all().matches.map((match) => match.id)) + 1;
    const match: Match = { id, ...matchFields(body) };
    store.add(match);
    res.status(201).json(match);
  };
}

/** Replaces a match. Use after checking that the user is a manager. */
export function updateMatch(store: MatchStore): RequestHandler {
  return (req, res) => {
    const current = findMatch(store, req.params['id']);
    if (!current) {
      refuse(res, 404, 'Not found.');
      return;
    }
    if (matchPhase(current) === 'finished') {
      refuse(res, 409, 'This match is finished, so it can no longer be edited.');
      return;
    }
    const body: Record<string, unknown> = req.body ?? {};
    const problem = matchProblem(body, store);
    if (problem) {
      refuse(res, 400, problem);
      return;
    }
    // Another stadium may not have the seats that fans already hold.
    if (
      body['stadiumId'] !== current.stadiumId &&
      reservedSeats(store.all().reservations, current.id).length
    ) {
      refuse(res, 409, 'The stadium cannot change, because seats are already reserved.');
      return;
    }
    const match: Match = { id: current.id, ...matchFields(body) };
    store.update(match);
    res.json(match);
  };
}

/** Lists the labels of the reserved seats. Anyone can call it, so it must not say who holds them. */
export function listReservedSeats(store: MatchStore): RequestHandler {
  return (req, res) => {
    const match = findMatch(store, req.params['id']);
    if (match) res.json(reservedSeats(store.all().reservations, match.id));
    else refuse(res, 404, 'Not found.');
  };
}

function findMatch(store: MatchStore, id: unknown): Match | undefined {
  return store.all().matches.find((match) => String(match.id) === id);
}

/** The labels of the seats reserved for a match, by anyone. */
export function reservedSeats(reservations: Reservation[], matchId: number): string[] {
  return reservations
    .filter((reservation) => reservation.matchId === matchId)
    .flatMap(({ seats }) => seats);
}

/** Answers with an error. `details` helps the client respond to it. */
export function refuse(res: Response, status: number, message: string, details?: object): void {
  res.status(status).json({ message, ...details });
}

/** Copies the fields one by one, so a client cannot change the id or add others. Check them first. */
function matchFields(body: Record<string, unknown>): MatchInput {
  const [linesman1, linesman2] = body['linesmen'] as string[];
  return {
    homeTeamId: body['homeTeamId'] as number,
    awayTeamId: body['awayTeamId'] as number,
    stadiumId: body['stadiumId'] as number,
    kickoff: body['kickoff'] as string,
    mainReferee: (body['mainReferee'] as string).trim(),
    linesmen: [linesman1.trim(), linesman2.trim()],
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
