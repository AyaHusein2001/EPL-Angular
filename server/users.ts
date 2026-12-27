import { compareSync, hashSync } from 'bcryptjs';
import type { RequestHandler } from 'express';
import { matchPhase } from '../src/app/shared/models/match-schedule.ts';
import { isStrongPassword } from '../src/app/shared/validators/account-rules.ts';
import type { UserStore } from './auth.ts';
import {
  currentUser,
  forbid,
  PASSWORD_RULE,
  personalData,
  personalDataProblem,
  toPublicUser,
} from './auth.ts';
import type { StoredUser } from './db.model.ts';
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

/**
 * Changes the personal data of the signed-in user, and the password if a new one is sent. Username,
 * email, role and status in the body are ignored. Use after `authenticate`.
 */
export function updateProfile(users: UserStore): RequestHandler {
  return (req, res) => {
    const user = currentUser(res);
    if (String(user.id) !== req.params['id']) {
      forbid(res);
      return;
    }
    const body: Record<string, unknown> = req.body ?? {};
    const problem = personalDataProblem(body);
    if (problem) {
      refuse(res, 400, problem);
      return;
    }
    const { currentPassword, newPassword } = body;
    let { passwordHash } = user;
    if (newPassword != null) {
      if (typeof newPassword !== 'string' || !isStrongPassword(newPassword)) {
        refuse(res, 400, `newPassword ${PASSWORD_RULE}`);
        return;
      }
      if (typeof currentPassword !== 'string' || !compareSync(currentPassword, passwordHash)) {
        // Not 401 or 403: the session is fine. `field` lets the form show it in the right place.
        refuse(res, 400, 'The current password is wrong.', { field: 'currentPassword' });
        return;
      }
      passwordHash = hashSync(newPassword, 10);
    }

    // Every stored field is listed, so an address that was left out is removed.
    const { id, username, email, role, status, photo } = user;
    const updated: StoredUser = {
      id,
      username,
      ...personalData(body),
      email,
      role,
      status,
      ...(photo ? { photo } : {}),
      passwordHash,
    };
    users.update(updated);
    res.json(toPublicUser(updated));
  };
}

/** Room for about 60 KB of picture. The app sends far less. */
const MAX_PHOTO_LENGTH = 80_000;
/** How the bytes of each kind of picture start, in Base64. */
const PHOTO =
  /^data:image\/(jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo|webp;base64,UklGR)[A-Za-z0-9+/]*={0,2}$/;

/** Saves the photo of the signed-in user. Use after `authenticate`. */
export function setPhoto(users: UserStore): RequestHandler {
  return (req, res) => {
    const user = currentUser(res);
    if (String(user.id) !== req.params['id']) {
      forbid(res);
      return;
    }
    const { photo }: Record<string, unknown> = req.body ?? {};
    // Only pictures: other data addresses, such as SVG or HTML, can hold scripts.
    if (typeof photo !== 'string' || photo.length > MAX_PHOTO_LENGTH || !PHOTO.test(photo)) {
      refuse(res, 400, 'The photo must be a JPEG, PNG or WebP picture of up to 60 KB.');
      return;
    }
    const updated: StoredUser = { ...user, photo };
    users.update(updated);
    res.json(toPublicUser(updated));
  };
}

/** Removes the photo of the signed-in user. Use after `authenticate`. */
export function removePhoto(users: UserStore): RequestHandler {
  return (req, res) => {
    const { photo: _, ...user } = currentUser(res);
    if (String(user.id) !== req.params['id']) {
      forbid(res);
      return;
    }
    users.update(user);
    res.json(toPublicUser(user));
  };
}
