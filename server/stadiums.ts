import type { RequestHandler } from 'express';
import type { Stadium } from '../src/app/shared/models/stadium.model.ts';
import { isSameName } from '../src/app/shared/validators/match-rules.ts';
import {
  isCountUpTo,
  MAX_ROWS,
  MAX_SEATS_PER_ROW,
} from '../src/app/shared/validators/stadium-rules.ts';

/** The parts of the database that stadiums need. */
export interface StadiumStore {
  all(): Stadium[];
  add(stadium: Stadium): void;
}

/** Use after checking that the user is a manager. */
export function createStadium(store: StadiumStore): RequestHandler {
  return (req, res) => {
    const { name, city, rows, seatsPerRow }: Record<string, unknown> = req.body ?? {};
    const refuse = (status: number, message: string) => res.status(status).json({ message });

    if (typeof name !== 'string' || !name.trim()) return void refuse(400, 'name is required.');
    if (typeof city !== 'string' || !city.trim()) return void refuse(400, 'city is required.');
    if (!isCountUpTo(rows, MAX_ROWS)) {
      return void refuse(400, `rows must be a whole number from 1 to ${MAX_ROWS}.`);
    }
    if (!isCountUpTo(seatsPerRow, MAX_SEATS_PER_ROW)) {
      return void refuse(400, `seatsPerRow must be a whole number from 1 to ${MAX_SEATS_PER_ROW}.`);
    }
    if (store.all().some((stadium) => isSameName(stadium.name, name))) {
      return void refuse(409, 'A stadium with this name already exists.');
    }

    // Fields are copied one by one, so a client cannot set its own id or add other fields.
    const stadium: Stadium = {
      id: Math.max(0, ...store.all().map(({ id }) => id)) + 1,
      name: name.trim(),
      city: city.trim(),
      rows,
      seatsPerRow,
    };
    store.add(stadium);
    res.status(201).json(stadium);
  };
}
