import type { Application, ErrorRequestHandler, RequestHandler } from 'express';
import jsonServer from 'json-server';
import type { UserStore } from './auth.ts';
import {
  allow,
  approveUser,
  authenticate,
  currentUser,
  forbid,
  login,
  register,
  toPublicUser,
} from './auth.ts';
import type { Database } from './db.model.ts';
import type { MatchStore } from './matches.ts';
import { createMatch, listReservedSeats, updateMatch } from './matches.ts';
import type { ReservationStore } from './reservations.ts';
import { cancelReservation, createReservation } from './reservations.ts';
import type { StadiumStore } from './stadiums.ts';
import { createStadium } from './stadiums.ts';
import { removePhoto, removeUser, setPhoto, updateProfile } from './users.ts';

interface AppOptions {
  /** Path of the JSON file, or the data itself to keep it in memory. */
  data: string | Database;
  jwtSecret: string;
  logger?: boolean;
}

/**
 * Builds the API. Access is denied unless a route below allows it, because JSON Server alone
 * would expose everything, including password hashes at /db.
 */
export function createApp({ data, jwtSecret, logger = false }: AppOptions): Application {
  const crud = jsonServer.router<Database>(data as Database);
  const db = () => crud.db.getState();
  // Counts on after a removal, so a removed user's token or old tickets never fit a newer account.
  let lastUserId = Math.max(
    0,
    ...db().users.map(({ id }) => id),
    ...db().reservations.map(({ userId }) => userId),
  );
  const users: UserStore = {
    all: () => db().users,
    nextId: () => ++lastUserId,
    add: (user) => {
      db().users.push(user);
      crud.db.write();
    },
    update: (user) => {
      const list = db().users;
      list[list.findIndex(({ id }) => id === user.id)] = user;
      crud.db.write();
    },
    remove: (id) => {
      const list = db().users;
      list.splice(
        list.findIndex((user) => user.id === id),
        1,
      );
      crud.db.write();
    },
  };
  const matches: MatchStore = {
    all: db,
    add: (match) => {
      db().matches.push(match);
      crud.db.write();
    },
    update: (match) => {
      const list = db().matches;
      list[list.findIndex(({ id }) => id === match.id)] = match;
      crud.db.write();
    },
  };
  const stadiums: StadiumStore = {
    all: () => db().stadiums,
    add: (stadium) => {
      db().stadiums.push(stadium);
      crud.db.write();
    },
  };
  // Counts on after a cancellation, so an old page cannot cancel a newer reservation by its id.
  let lastReservationId = Math.max(0, ...db().reservations.map(({ id }) => id));
  const reservations: ReservationStore = {
    all: db,
    nextId: () => ++lastReservationId,
    add: (reservation) => {
      db().reservations.push(reservation);
      crud.db.write();
    },
    remove: (id) => {
      const list = db().reservations;
      list.splice(
        list.findIndex((reservation) => reservation.id === id),
        1,
      );
      crud.db.write();
    },
  };
  const signedIn = authenticate(users, jwtSecret);

  const app = jsonServer.create();
  app.use(jsonServer.defaults({ logger, bodyParser: true }));
  app.use(ignoreRelations);

  app.post('/auth/register', register(users));
  app.post('/auth/login', login(users, jwtSecret));

  // Anyone can read these.
  for (const collection of ['matches', 'teams', 'stadiums']) {
    app.get([`/${collection}`, `/${collection}/:id`], crud);
  }
  app.get('/matches/:id/seats', listReservedSeats(matches));

  // Managers maintain matches and stadiums.
  app.post('/matches', signedIn, allow('manager'), createMatch(matches));
  app.post('/stadiums', signedIn, allow('manager'), createStadium(stadiums));
  app.put('/matches/:id', signedIn, allow('manager'), updateMatch(matches));

  // Users: administrators read, approve and remove all, everyone else reads only their own record.
  // Personal data is changed only by its owner.
  app.get('/users', signedIn, allow('administrator'), (_req, res) => {
    res.json(db().users.map(toPublicUser));
  });
  app.get('/users/:id', signedIn, (req, res) => {
    const { id, role } = currentUser(res);
    if (role !== 'administrator' && String(id) !== req.params['id']) {
      forbid(res);
      return;
    }
    const user = db().users.find((candidate) => String(candidate.id) === req.params['id']);
    if (user) res.json(toPublicUser(user));
    else notFound(res);
  });
  app.put('/users/:id', signedIn, updateProfile(users));
  app.put('/users/:id/photo', signedIn, setPhoto(users));
  app.delete('/users/:id/photo', signedIn, removePhoto(users));
  app.post('/users/:id/approval', signedIn, allow('administrator'), approveUser(users));
  app.delete('/users/:id', signedIn, allow('administrator'), removeUser(users, reservations));

  // Reservations: fans read, create and cancel their own. Never open these to JSON Server's router.
  app.get('/reservations', signedIn, allow('fan'), (_req, res) => {
    const { id } = currentUser(res);
    res.json(db().reservations.filter((reservation) => reservation.userId === id));
  });
  app.get('/reservations/:id', signedIn, allow('fan'), (req, res) => {
    const { id } = currentUser(res);
    // Same answer for "not yours" and "does not exist", so ids cannot be probed.
    const reservation = db().reservations.find(
      (candidate) => String(candidate.id) === req.params['id'] && candidate.userId === id,
    );
    if (reservation) res.json(reservation);
    else notFound(res);
  });
  app.post('/reservations', signedIn, allow('fan'), createReservation(reservations));
  app.delete('/reservations/:id', signedIn, allow('fan'), cancelReservation(reservations));

  // Everything else is closed.
  app.use(['/matches', '/teams', '/stadiums', '/users', '/reservations'], signedIn, (_req, res) =>
    forbid(res),
  );
  app.use((_req, res) => notFound(res));
  app.use(handleError);
  return app;
}

/** Drops JSON Server's relation parameters: `/matches?_embed=reservations` would leak bookings. */
const ignoreRelations: RequestHandler = (req, _res, next) => {
  delete req.query['_embed'];
  delete req.query['_expand'];
  next();
};

function notFound(res: Parameters<RequestHandler>[1]): void {
  res.status(404).json({ message: 'Not found.' });
}

// Express recognises error handlers by their four parameters.
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ message: 'The request could not be read.' });
    return;
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on the server.' });
};
