import type { RequestHandler } from 'express';
import { matchPhase } from '../src/app/shared/models/match-schedule.ts';
import type { UserStore } from './auth.ts';
import { currentUser } from './auth.ts';
import { refuse } from './matches.ts';
import type { ReservationStore } from './reservations.ts';

/**
 * Removes an account and its reservations for upcoming matches, which frees the seats. Matches that
 * have started keep theirs as a record. Use after checking that the user is an administrator.
 */
export function removeUser(users: UserStore, store: ReservationStore): RequestHandler {
  return (req, res) => {
    const user = users.all().find(({ id }) => String(id) === req.params['id']);
    if (!user) {
      refuse(res, 404, 'This user does not exist.');
      return;
    }
    if (user.id === currentUser(res).id) {
      refuse(res, 409, 'You cannot remove your own account.');
      return;
    }
    const { matches, reservations } = store.all();
    const upcoming = new Set(
      matches.filter((match) => matchPhase(match) === 'upcoming').map(({ id }) => id),
    );
    // `filter` makes a copy, so removing from the list does not disturb the loop.
    for (const { id } of reservations.filter(
      ({ userId, matchId }) => userId === user.id && upcoming.has(matchId),
    )) {
      store.remove(id);
    }
    users.remove(user.id);
    res.status(204).end();
  };
}
