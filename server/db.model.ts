import type { Match } from '../src/app/shared/models/match.model';
import type { Reservation } from '../src/app/shared/models/reservation.model';
import type { Stadium } from '../src/app/shared/models/stadium.model';
import type { Team } from '../src/app/shared/models/team.model';
import type { User } from '../src/app/shared/models/user.model';

/** A user as stored. Strip `passwordHash` before sending it to a client. */
export interface StoredUser extends User {
  passwordHash: string;
}

/** The shape of db.json. */
export interface Database {
  users: StoredUser[];
  teams: Team[];
  stadiums: Stadium[];
  matches: Match[];
  reservations: Reservation[];
}
