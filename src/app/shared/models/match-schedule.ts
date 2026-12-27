import type { Match } from './match.model';

/** How long a match lasts, with half-time and stoppages. */
const MATCH_LENGTH_MS = 2 * 60 * 60 * 1000;

export type MatchPhase = 'upcoming' | 'in progress' | 'finished';

/** Compare matches by this, not by the text: the offset changes with Egyptian summer time. */
const kickoffTime = (match: Match) => Date.parse(match.kickoff);

export function matchPhase(match: Match, now = Date.now()): MatchPhase {
  const elapsed = now - kickoffTime(match);
  if (elapsed < 0) return 'upcoming';
  return elapsed < MATCH_LENGTH_MS ? 'in progress' : 'finished';
}

/** The matches in one phase: upcoming ones soonest first, the others latest first. */
export function matchesIn<T extends Match>(
  phase: MatchPhase,
  matches: readonly T[],
  now = Date.now(),
): T[] {
  const direction = phase === 'upcoming' ? 1 : -1;
  return matches
    .filter((match) => matchPhase(match, now) === phase)
    .sort((a, b) => direction * (kickoffTime(a) - kickoffTime(b)));
}
