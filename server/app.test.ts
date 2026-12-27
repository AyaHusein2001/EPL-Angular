import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from './app.ts';
import type { Database } from './db.model.ts';
import { createSeed, DEMO_PASSWORD } from './seed.ts';

const SECRET = 'test-secret-that-is-long-enough-to-use';
const NEW_USER = {
  username: 'nour',
  password: 'Secret@2027',
  firstName: 'Nour',
  lastName: 'Samy',
  birthDate: '2000-01-01',
  gender: 'female',
  city: 'Cairo',
  email: 'nour@example.com',
  role: 'fan',
};

/** Kick-off is a week away, so the match stays valid whenever the tests run. */
const NEW_MATCH = {
  homeTeamId: 3,
  awayTeamId: 1,
  stadiumId: 2,
  kickoff: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
};

const NEW_STADIUM = { name: 'Aswan Stadium', city: 'Aswan', rows: 20, seatsPerRow: 30 };

let data: Database;
let server: Server;
let base: string;

async function call(
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return { status: response.status, text, body: text ? JSON.parse(text) : undefined };
}

async function tokenFor(username: string): Promise<string> {
  const { body } = await call('POST', '/auth/login', {
    body: { username, password: DEMO_PASSWORD },
  });
  return body.token;
}

describe('API', () => {
  beforeEach(async () => {
    server?.close();
    data = createSeed(new Date());
    server = createApp({ data, jwtSecret: SECRET }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => server.close());

  describe('register', () => {
    it('creates a pending user whatever status and id the client sends', async () => {
      const { status, body } = await call('POST', '/auth/register', {
        body: { ...NEW_USER, status: 'approved', id: 1 },
      });
      assert.equal(status, 201);
      assert.equal(body.status, 'pending');
      assert.equal(body.id, 5);
    });

    it('stores the password hashed and does not return it', async () => {
      const { text } = await call('POST', '/auth/register', { body: NEW_USER });
      assert.ok(!text.includes('password'));
      assert.ok(!JSON.stringify(data).includes(NEW_USER.password));
      assert.match(data.users.at(-1)!.passwordHash, /^\$2/);
    });

    it('accepts a manager but not an administrator or an unknown role', async () => {
      for (const [role, expected] of [
        ['manager', 201],
        ['administrator', 400],
        ['owner', 400],
        [undefined, 400],
      ]) {
        const body = { ...NEW_USER, username: `user-${role}`, role };
        assert.equal((await call('POST', '/auth/register', { body })).status, expected);
      }
    });

    it('returns 409 for a username in use, ignoring case', async () => {
      const body = { ...NEW_USER, username: 'FAN1' };
      assert.equal((await call('POST', '/auth/register', { body })).status, 409);
    });

    it('returns 400 for missing or invalid details, and saves nothing', async () => {
      for (const wrong of [
        { firstName: ' ' },
        { email: 'nour@example' },
        { password: 'secret' },
        { birthDate: '2999-01-01' },
        { birthDate: '2001-02-29' },
        { city: 'Paris' },
        { gender: 'x' },
      ]) {
        const { status } = await call('POST', '/auth/register', {
          body: { ...NEW_USER, ...wrong },
        });
        assert.equal(status, 400, JSON.stringify(wrong));
      }
      assert.equal(data.users.length, 4);
    });
  });

  describe('login', () => {
    it('returns a token with user id, role and expiry', async () => {
      const { status, body, text } = await call('POST', '/auth/login', {
        body: { username: 'fan1', password: DEMO_PASSWORD },
      });
      const claims = jwt.verify(body.token, SECRET) as jwt.JwtPayload;
      assert.equal(status, 200);
      assert.equal(claims.sub, '3');
      assert.equal(claims['role'], 'fan');
      assert.ok(claims.exp! > Date.now() / 1000);
      assert.ok(!text.includes('passwordHash'));
    });

    it('returns 401 for a wrong password, an unknown user and an empty body', async () => {
      for (const body of [
        { username: 'fan1', password: 'nope' },
        { username: 'nobody', password: DEMO_PASSWORD },
        {},
      ]) {
        assert.equal((await call('POST', '/auth/login', { body })).status, 401);
      }
    });

    it('returns 403 for a pending user, but only with the right password', async () => {
      await call('POST', '/auth/register', { body: NEW_USER });
      const { username, password } = NEW_USER;
      const pending = await call('POST', '/auth/login', { body: { username, password } });
      assert.equal(pending.status, 403);
      assert.match(pending.body.message, /approval/);
      const wrong = await call('POST', '/auth/login', { body: { username, password: 'nope' } });
      assert.equal(wrong.status, 401);
    });
  });

  describe('tokens', () => {
    it('rejects missing, malformed, expired, unsigned and foreign tokens', async () => {
      const claims = { sub: '1', role: 'administrator' };
      for (const token of [
        undefined,
        'rubbish',
        jwt.sign(claims, SECRET, { expiresIn: -1 }),
        jwt.sign(claims, 'another-secret-that-is-long-enough!!'),
        jwt.sign(claims, '', { algorithm: 'none' }),
      ]) {
        assert.equal((await call('GET', '/users', { token })).status, 401);
      }
    });

    it('trusts the stored role, not the one in the token', async () => {
      const token = jwt.sign({ sub: '3', role: 'administrator' }, SECRET);
      assert.equal((await call('GET', '/users', { token })).status, 403);
    });
  });

  describe('create match', () => {
    let token: string;
    beforeEach(async () => {
      token = await tokenFor('manager');
    });

    it('saves the match with its own id and only the known fields', async () => {
      const body = { ...NEW_MATCH, id: 1, note: 'x', mainReferee: ' Karim Mansour ' };
      const created = await call('POST', '/matches', { token, body });
      assert.equal(created.status, 201);
      assert.deepEqual(created.body, { id: 13, ...NEW_MATCH });
      assert.deepEqual((await call('GET', '/matches/13')).body, { id: 13, ...NEW_MATCH });
    });

    it('returns 400 for missing or invalid details, and saves nothing', async () => {
      for (const wrong of [
        ...Object.keys(NEW_MATCH).map((field) => ({ [field]: undefined })),
        { homeTeamId: 99 },
        { homeTeamId: '3' },
        { awayTeamId: 99 },
        { awayTeamId: NEW_MATCH.homeTeamId },
        { stadiumId: 99 },
        { kickoff: new Date(Date.now() - 1000).toISOString() },
        { kickoff: 'soon' },
        { kickoff: '2999-01-01' },
        { kickoff: '2999-01-01T20:00' },
        { kickoff: '2999-02-30T20:00:00Z' },
        { kickoff: 32503680000000 },
        { mainReferee: ' ' },
        { mainReferee: 'tarek  ADEL ' },
        { linesmen: ['Tarek Adel'] },
        { linesmen: ['Tarek Adel', 'Hany Fouad', 'Wael Samir'] },
        { linesmen: ['Tarek Adel', ''] },
        { linesmen: ['Tarek Adel', 'tarek adel'] },
        { linesmen: 'ab' },
      ]) {
        const { status, body } = await call('POST', '/matches', {
          token,
          body: { ...NEW_MATCH, ...wrong },
        });
        assert.equal(status, 400, JSON.stringify(wrong));
        assert.equal(typeof body.message, 'string');
      }
      assert.equal((await call('POST', '/matches', { token })).status, 400);
      assert.equal(data.matches.length, 12);
    });
  });

  // In the seed, matches 1 and 2 are finished, 3 has reserved seats and 5 has none.
  describe('update match', () => {
    let token: string;
    beforeEach(async () => {
      token = await tokenFor('manager');
    });
    const put = (id: number, body: unknown) => call('PUT', `/matches/${id}`, { token, body });

    it('replaces the match but keeps its id and only the known fields', async () => {
      const { status, body } = await put(5, { ...NEW_MATCH, id: 1, note: 'x' });
      assert.equal(status, 200);
      assert.deepEqual(body, { id: 5, ...NEW_MATCH });
      assert.deepEqual((await call('GET', '/matches/5')).body, { id: 5, ...NEW_MATCH });
      assert.equal(data.matches.length, 12);
    });

    it('returns 400 for the same mistakes as creating one', async () => {
      const before = JSON.stringify(data.matches);
      for (const wrong of [
        { awayTeamId: NEW_MATCH.homeTeamId },
        { stadiumId: 99 },
        { kickoff: new Date(Date.now() - 1000).toISOString() },
        { mainReferee: 'Tarek Adel' },
        { linesmen: undefined },
      ]) {
        assert.equal((await put(5, { ...NEW_MATCH, ...wrong })).status, 400, JSON.stringify(wrong));
      }
      assert.equal(JSON.stringify(data.matches), before);
    });

    it('keeps the stadium once seats are reserved, but lets the rest change', async () => {
      const { stadiumId } = data.matches[2];
      const moved = await put(3, { ...NEW_MATCH, stadiumId: stadiumId + 1 });
      assert.equal(moved.status, 409);
      assert.match(moved.body.message, /seats are already reserved/);
      assert.equal(data.matches[2].stadiumId, stadiumId);
      assert.equal((await put(3, { ...NEW_MATCH, stadiumId })).status, 200);
      assert.equal(data.matches[2].mainReferee, NEW_MATCH.mainReferee);
    });

    it('returns 409 for a finished match and 404 for an unknown one', async () => {
      const before = JSON.stringify(data.matches);
      const finished = await put(1, NEW_MATCH);
      assert.equal(finished.status, 409);
      assert.match(finished.body.message, /finished/);
      assert.equal((await put(99, NEW_MATCH)).status, 404);
      assert.equal(JSON.stringify(data.matches), before);
    });
  });

  describe('create stadium', () => {
    let token: string;
    beforeEach(async () => {
      token = await tokenFor('manager');
    });
    const post = (body?: unknown) => call('POST', '/stadiums', { token, body });

    it('saves the stadium with its own id and only the known fields', async () => {
      const { status, body } = await post({ ...NEW_STADIUM, id: 1, note: 'x', city: ' Aswan ' });
      assert.equal(status, 201);
      assert.deepEqual(body, { id: 6, ...NEW_STADIUM });
      assert.deepEqual((await call('GET', '/stadiums/6')).body, { id: 6, ...NEW_STADIUM });
    });

    it('returns 400 for missing or invalid details, and saves nothing', async () => {
      for (const wrong of [
        ...Object.keys(NEW_STADIUM).map((field) => ({ [field]: undefined })),
        { name: ' ' },
        { city: 5 },
        { rows: 0 },
        { rows: 21 },
        { rows: 2.5 },
        { rows: '5' },
        { seatsPerRow: -1 },
        { seatsPerRow: 31 },
      ]) {
        const { status } = await post({ ...NEW_STADIUM, ...wrong });
        assert.equal(status, 400, JSON.stringify(wrong));
      }
      assert.equal((await post()).status, 400);
      assert.equal(data.stadiums.length, 5);
    });

    it('returns 409 for a name in use, ignoring case and extra spaces', async () => {
      const { status } = await post({ ...NEW_STADIUM, name: ' suez  STADIUM' });
      assert.equal(status, 409);
      assert.equal(data.stadiums.length, 5);
    });

    it('lets a match use the new stadium at once', async () => {
      const { id } = (await post(NEW_STADIUM)).body;
      const body = { ...NEW_MATCH, stadiumId: id };
      assert.equal((await call('POST', '/matches', { token, body })).status, 201);
    });
  });

  // In the seed, fan1 holds B7 to B9 for match 4, which overlaps match 5. Fan2 holds A10 for match 12.
  describe('reservations', () => {
    const HOUR = 60 * 60 * 1000;
    let fan1: string;
    let fan2: string;
    beforeEach(async () => {
      [fan1, fan2] = [await tokenFor('fan1'), await tokenFor('fan2')];
    });
    const reserve = (token: string | undefined, matchId: unknown, seats: unknown, extra = {}) =>
      call('POST', '/reservations', { token, body: { matchId, seats, ...extra } });
    const cancel = (token: string | undefined, id: number) =>
      call('DELETE', `/reservations/${id}`, { token });
    const seatsOf = async (id: number) => (await call('GET', `/matches/${id}/seats`)).body;
    const kickOffIn = (matchId: number, ms: number) => {
      data.matches[matchId - 1].kickoff = new Date(Date.now() + ms).toISOString();
    };

    it('reserves several seats for the user of the token, whatever the body says', async () => {
      const { status, body } = await reserve(fan1, 6, ['L24', 'A1'], {
        id: 1,
        userId: 4,
        ticketNumber: 'MINE',
        note: 'x',
      });
      assert.equal(status, 201);
      const { ticketNumber, createdAt, ...rest } = body;
      assert.deepEqual(rest, { id: 6, userId: 3, matchId: 6, seats: ['L24', 'A1'] });
      assert.match(ticketNumber, /^EPL-[0-9A-F]{10}$/);
      assert.ok(Math.abs(Date.now() - Date.parse(createdAt)) < 60_000);
      assert.deepEqual(data.reservations.at(-1), body);
      assert.deepEqual(await seatsOf(6), ['L24', 'A1']);
    });

    it('returns 409 with the taken seats, and reserves none', async () => {
      const before = JSON.stringify(data.reservations);
      const { status, body } = await reserve(fan2, 4, ['B6', 'B7', 'B9']);
      assert.equal(status, 409);
      assert.deepEqual(body.takenSeats, ['B7', 'B9']);
      assert.ok(!JSON.stringify(body).includes('userId'));
      assert.equal(JSON.stringify(data.reservations), before);
    });

    it('gives a seat to only one of many simultaneous requests', async () => {
      const answers = await Promise.all(
        Array.from({ length: 10 }, (_, i) => reserve(i % 2 ? fan1 : fan2, 6, ['C3', `D${i + 1}`])),
      );
      const statuses = answers.map(({ status }) => status).sort();
      assert.deepEqual(statuses, [201, ...Array(9).fill(409)]);
      assert.equal((await seatsOf(6)).length, 2);
    });

    it('returns 400 for an unknown match or wrong seats, and saves nothing', async () => {
      const before = JSON.stringify(data.reservations);
      // Match 6 is in a lounge of 12 rows (A to L) of 24 seats.
      const wrong: [unknown, unknown][] = [
        [99, ['A1']],
        ['6', ['A1']],
        [undefined, ['A1']],
        [6, undefined],
        [6, []],
        [6, 'A1'],
        [6, [1]],
        [6, [null]],
        [6, ['A1', 'A1']],
        ...['M1', 'A25', 'A0', 'A-1', 'a1', 'A01', 'A1.0', ' A1', 'A', '', '1', 'AA1', 'A1e0'].map(
          (seat): [number, string[]] => [6, ['B1', seat]],
        ),
      ];
      for (const [matchId, seats] of wrong) {
        const { status } = await reserve(fan1, matchId, seats);
        assert.equal(status, 400, JSON.stringify([matchId, seats]));
      }
      assert.equal((await call('POST', '/reservations', { token: fan1 })).status, 400);
      assert.equal(JSON.stringify(data.reservations), before);
    });

    it('refuses a match that has started or finished', async () => {
      assert.equal((await reserve(fan2, 1, ['A1'])).status, 409);
      kickOffIn(6, -1000);
      const { status, body } = await reserve(fan2, 6, ['A1']);
      assert.equal(status, 409);
      assert.match(body.message, /has started/);
      assert.equal(data.reservations.length, 5);
    });

    it("refuses a match that overlaps another of the fan's, and names the reservation", async () => {
      const { status, body } = await reserve(fan1, 5, ['A1']);
      assert.equal(status, 409);
      assert.deepEqual(body.conflictingReservation, data.reservations[2]);
      // The other fan has no reservation at that time.
      assert.equal((await reserve(fan2, 5, ['A1'])).status, 201);
    });

    it('counts matches less than 2 hours apart as overlapping, before or after', async () => {
      const kickoff = Date.parse(data.matches[3].kickoff);
      for (const [hours, expected] of [
        [1.99, 409],
        [-1.99, 409],
        [2, 201],
        [-2, 201],
      ]) {
        data.matches[4].kickoff = new Date(kickoff + hours * HOUR).toISOString();
        const { status, body } = await reserve(fan1, 5, ['A1']);
        assert.equal(status, expected, `${hours} hours`);
        if (status === 201) assert.equal((await cancel(fan1, body.id)).status, 204);
      }
    });

    it('allows more seats for the same match, each with its own ticket number', async () => {
      const tickets = new Set(data.reservations.map(({ ticketNumber }) => ticketNumber));
      for (const seat of ['A1', 'A2', 'A3']) {
        const { status, body } = await reserve(fan1, 4, [seat]);
        assert.equal(status, 201);
        tickets.add(body.ticketNumber);
      }
      assert.equal(tickets.size, 8);
    });

    it('cancels a reservation, which frees its seats and the time', async () => {
      const { status, text } = await cancel(fan1, 3);
      assert.equal(status, 204);
      assert.equal(text, '');
      assert.deepEqual(await seatsOf(4), []);
      assert.equal((await call('GET', '/reservations/3', { token: fan1 })).status, 404);
      assert.equal((await cancel(fan1, 3)).status, 404);
      assert.equal((await reserve(fan1, 5, ['A1'])).status, 201);
      assert.equal((await reserve(fan2, 12, ['B7'])).status, 201);
    });

    it('never gives the id of a cancelled reservation to a new one', async () => {
      assert.equal((await cancel(fan2, 5)).status, 204);
      assert.equal((await reserve(fan2, 12, ['A10'])).body.id, 6);
    });

    it('cancels only until 72 hours before kick-off', async () => {
      kickOffIn(4, 72 * HOUR - 1000);
      const late = await cancel(fan1, 3);
      assert.equal(late.status, 409);
      assert.match(late.body.message, /72 hours/);
      assert.equal((await cancel(fan1, 1)).status, 409); // Finished
      assert.equal(data.reservations.length, 5);
      // A minute of room, because time passes before the server looks.
      kickOffIn(4, 72 * HOUR + 60_000);
      assert.equal((await cancel(fan1, 3)).status, 204);
    });

    it("does not cancel another fan's reservation, or say that it exists", async () => {
      const others = await cancel(fan2, 3);
      const unknown = await cancel(fan2, 99);
      assert.equal(others.status, 404);
      assert.deepEqual(others.body, unknown.body);
      assert.equal(data.reservations.length, 5);
    });

    it('is only for fans', async () => {
      const refused: [string | undefined, number][] = [
        [undefined, 401],
        [await tokenFor('manager'), 403],
        [await tokenFor('admin'), 403],
      ];
      for (const [token, expected] of refused) {
        assert.equal((await reserve(token, 6, ['A1'])).status, expected);
        assert.equal((await cancel(token, 3)).status, expected);
      }
      assert.equal(data.reservations.length, 5);
    });
  });

  describe('approving users', () => {
    const NEW_ID = 5;
    const approve = (token?: string, id = NEW_ID, body?: object) =>
      call('POST', `/users/${id}/approval`, { token, body });
    const logIn = () =>
      call('POST', '/auth/login', {
        body: { username: NEW_USER.username, password: NEW_USER.password },
      });

    for (const role of ['fan', 'manager']) {
      it(`lets a person log in as a ${role} when they asked for that`, async () => {
        await call('POST', '/auth/register', { body: { ...NEW_USER, role } });
        assert.equal((await logIn()).status, 403);

        const { status, body, text } = await approve(await tokenFor('admin'));
        assert.equal(status, 200);
        assert.equal(body.id, NEW_ID);
        assert.equal(body.status, 'approved');
        assert.ok(!text.includes('passwordHash'));

        const login = await logIn();
        assert.equal(login.status, 200);
        assert.equal(login.body.user.role, role);
        assert.equal((jwt.verify(login.body.token, SECRET) as jwt.JwtPayload)['role'], role);
      });
    }

    it('changes only the status, whatever the client sends', async () => {
      await call('POST', '/auth/register', { body: NEW_USER });
      const before = structuredClone(data.users);
      const body = { id: 1, role: 'administrator', username: 'root', status: 'pending' };
      assert.equal((await approve(await tokenFor('admin'), NEW_ID, body)).status, 200);
      before.at(-1)!.status = 'approved';
      assert.deepEqual(data.users, before);
    });

    it('accepts a second approval, and answers 404 for an unknown user', async () => {
      await call('POST', '/auth/register', { body: NEW_USER });
      const admin = await tokenFor('admin');
      assert.equal((await approve(admin)).status, 200);
      assert.equal((await approve(admin)).status, 200);
      assert.equal((await approve(admin, 99)).status, 404);
      assert.equal(data.users.length, 5);
    });

    it('is only for administrators', async () => {
      await call('POST', '/auth/register', { body: NEW_USER });
      assert.equal((await approve()).status, 401);
      assert.equal((await approve(await tokenFor('fan1'))).status, 403);
      assert.equal((await approve(await tokenFor('manager'))).status, 403);
      assert.equal(data.users.at(-1)!.status, 'pending');
    });
  });

  describe('removing users', () => {
    const remove = (token: string | undefined, id: number) =>
      call('DELETE', `/users/${id}`, { token });
    const seats = async (matchId: number) => (await call('GET', `/matches/${matchId}/seats`)).body;

    it("frees a fan's seats in upcoming matches and keeps the rest", async () => {
      assert.equal((await remove(await tokenFor('admin'), 3)).status, 204);
      assert.deepEqual(
        data.users.map(({ id }) => id),
        [1, 2, 4],
      );
      assert.deepEqual(await seats(3), ['C6', 'C7']); // Only fan2's seats are left
      assert.deepEqual(await seats(4), []);
      // The finished match keeps its record, and fan2 loses nothing.
      assert.deepEqual(
        data.reservations.map(({ id }) => id),
        [1, 4, 5],
      );
      const { status } = await call('POST', '/reservations', {
        token: await tokenFor('fan2'),
        body: { matchId: 4, seats: ['B7'] },
      });
      assert.equal(status, 201);
    });

    it('stops the token of the removed user at once, and their login', async () => {
      const [admin, fan] = [await tokenFor('admin'), await tokenFor('fan1')];
      assert.equal((await call('GET', '/reservations', { token: fan })).status, 200);
      await remove(admin, 3);
      assert.equal((await call('GET', '/reservations', { token: fan })).status, 401);
      const body = { username: 'fan1', password: DEMO_PASSWORD };
      assert.equal((await call('POST', '/auth/login', { body })).status, 401);
    });

    it('never gives the id of a removed user to somebody new', async () => {
      const [admin, removed] = [await tokenFor('admin'), await tokenFor('fan2')];
      await remove(admin, 4);
      const { body } = await call('POST', '/auth/register', { body: NEW_USER });
      assert.equal(body.id, 5);
      await call('POST', `/users/${body.id}/approval`, { token: admin });
      assert.equal((await call('GET', '/reservations', { token: removed })).status, 401);
    });

    it('rejects a pending user', async () => {
      await call('POST', '/auth/register', { body: NEW_USER });
      assert.equal((await remove(await tokenFor('admin'), 5)).status, 204);
      assert.equal(data.users.length, 4);
    });

    it('refuses the own account and unknown users', async () => {
      const admin = await tokenFor('admin');
      const own = await remove(admin, 1);
      assert.equal(own.status, 409);
      assert.match(own.body.message, /your own account/);
      assert.equal((await remove(admin, 99)).status, 404);
      assert.equal(data.users.length, 4);
    });

    it('is only for administrators', async () => {
      assert.equal((await remove(undefined, 4)).status, 401);
      assert.equal((await remove(await tokenFor('fan1'), 4)).status, 403);
      assert.equal((await remove(await tokenFor('fan1'), 3)).status, 403);
      assert.equal((await remove(await tokenFor('manager'), 4)).status, 403);
      assert.equal(data.users.length, 4);
      assert.equal(data.reservations.length, 5);
    });
  });

  describe('editing the profile', () => {
    const DETAILS = {
      firstName: 'Sara',
      lastName: 'Nabil',
      birthDate: '1998-01-02',
      gender: 'male',
      city: 'Giza',
      address: '1 New Street',
    };
    const edit = (token: string | undefined, body: object, id = 3) =>
      call('PUT', `/users/${id}`, { token, body });
    const canLogIn = async (password: string) =>
      (await call('POST', '/auth/login', { body: { username: 'fan1', password } })).status === 200;
    let fan: string;
    beforeEach(async () => {
      fan = await tokenFor('fan1');
    });

    it('saves the personal data and leaves everything else alone', async () => {
      const before = structuredClone(data.users);
      const { status, body, text } = await edit(fan, {
        ...DETAILS,
        firstName: ' Sara ',
        id: 1,
        username: 'root',
        email: 'root@example.com',
        role: 'administrator',
        status: 'pending',
        passwordHash: 'x',
        note: 'x',
      });
      assert.equal(status, 200);
      assert.ok(!text.includes('passwordHash'));
      assert.equal(body.firstName, 'Sara');
      assert.deepEqual(
        data.users,
        before.map((user) => (user.id === 3 ? { ...user, ...DETAILS } : user)),
      );
      assert.deepEqual((await call('GET', '/users/3', { token: fan })).body, body);
    });

    it('removes an address that is left out or empty', async () => {
      const { address: _, ...rest } = DETAILS;
      for (const body of [rest, { ...rest, address: ' ' }]) {
        await edit(fan, DETAILS);
        assert.equal((await edit(fan, body)).status, 200);
        assert.ok(!('address' in data.users[2]));
      }
    });

    it('returns 400 for missing or invalid details, and saves nothing', async () => {
      const before = structuredClone(data.users);
      for (const wrong of [
        { firstName: ' ' },
        { lastName: undefined },
        { birthDate: '2999-01-01' },
        { gender: 'other' },
        { city: 'Paris' },
        { address: 5 },
      ]) {
        const { status } = await edit(fan, { ...DETAILS, ...wrong });
        assert.equal(status, 400, JSON.stringify(wrong));
      }
      assert.deepEqual(data.users, before);
    });

    it('changes the password only with the current one', async () => {
      const before = structuredClone(data.users);
      const newPassword = 'Secret@2028';
      for (const currentPassword of [undefined, '', 'Wrong@2027', 5]) {
        const { status, body } = await edit(fan, { ...DETAILS, currentPassword, newPassword });
        assert.equal(status, 400);
        assert.equal(body.field, 'currentPassword');
      }
      const currentPassword = DEMO_PASSWORD;
      for (const weak of ['short', '', 5]) {
        const { status } = await edit(fan, { ...DETAILS, currentPassword, newPassword: weak });
        assert.equal(status, 400);
      }
      assert.deepEqual(data.users, before);

      assert.equal((await edit(fan, { ...DETAILS, currentPassword, newPassword })).status, 200);
      assert.equal(await canLogIn(newPassword), true);
      assert.equal(await canLogIn(DEMO_PASSWORD), false);
    });

    it('is only for the owner, not even for administrators', async () => {
      const before = structuredClone(data.users);
      assert.equal((await edit(undefined, DETAILS)).status, 401);
      assert.equal((await edit(fan, DETAILS, 4)).status, 403);
      assert.equal((await edit(await tokenFor('manager'), DETAILS)).status, 403);
      assert.equal((await edit(await tokenFor('admin'), DETAILS)).status, 403);
      assert.deepEqual(data.users, before);
    });
  });

  describe('profile photo', () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAA=';
    const save = (token: string | undefined, photo: unknown, id = 3) =>
      call('PUT', `/users/${id}/photo`, { token, body: { photo, role: 'administrator' } });
    const remove = (token: string | undefined, id = 3) =>
      call('DELETE', `/users/${id}/photo`, { token });
    let fan: string;
    beforeEach(async () => {
      fan = await tokenFor('fan1');
    });

    it('is saved, sent at login, kept when the profile changes, and removed', async () => {
      const before = structuredClone(data.users[2]);
      const saved = await save(fan, PNG);
      assert.equal(saved.status, 200);
      assert.ok(!saved.text.includes('passwordHash'));
      assert.deepEqual(data.users[2], { ...before, photo: PNG });

      const login = await call('POST', '/auth/login', {
        body: { username: 'fan1', password: DEMO_PASSWORD },
      });
      assert.equal(login.body.user.photo, PNG);

      const { passwordHash: _, ...details } = before;
      const edited = await call('PUT', '/users/3', {
        token: fan,
        body: { ...details, photo: 'x' },
      });
      assert.equal(edited.body.photo, PNG);

      const removed = await remove(fan);
      assert.equal(removed.status, 200);
      assert.ok(!('photo' in removed.body));
      assert.deepEqual(data.users[2], before);
    });

    it('must be a small picture', async () => {
      for (const wrong of [
        undefined,
        5,
        'https://example.com/me.png',
        'data:image/svg+xml;base64,PHN2Zz4=',
        'data:text/html;base64,iVBORw0KGgo=',
        'data:image/png;base64,PHN2Zz4=',
        `${PNG}" onerror="x`,
        `data:image/png;base64,iVBORw0KGgo${'A'.repeat(80_000)}`,
      ]) {
        assert.equal((await save(fan, wrong)).status, 400, String(wrong).slice(0, 50));
      }
      assert.ok(!('photo' in data.users[2]));
    });

    it('is changed only by its owner', async () => {
      await save(fan, PNG);
      for (const [token, status] of [
        [undefined, 401],
        [await tokenFor('fan2'), 403],
        [await tokenFor('admin'), 403],
      ] as const) {
        assert.equal((await save(token, `${PNG}`)).status, status);
        assert.equal((await remove(token)).status, status);
      }
      assert.equal(data.users[2].photo, PNG);
    });
  });

  describe('access', () => {
    let tokens: Record<'admin' | 'manager' | 'fan1', string>;
    beforeEach(async () => {
      tokens = {
        admin: await tokenFor('admin'),
        manager: await tokenFor('manager'),
        fan1: await tokenFor('fan1'),
      };
    });

    it('lets anyone read matches, teams and stadiums', async () => {
      for (const path of ['/matches', '/matches/1', '/teams', '/stadiums', '/stadiums/1']) {
        // A folder in `public` with the same name would answer instead, with a redirect.
        const response = await fetch(base + path, { redirect: 'manual' });
        assert.equal(response.status, 200, path);
        assert.match(response.headers.get('content-type')!, /json/, path);
      }
    });

    it('lets only managers write matches and stadiums', async () => {
      const writes: [string, string, object][] = [
        ['POST', '/matches', NEW_MATCH],
        ['PUT', '/matches/5', NEW_MATCH],
        ['POST', '/stadiums', NEW_STADIUM],
      ];
      for (const [method, path, body] of writes) {
        const status = async (token?: string) => (await call(method, path, { token, body })).status;
        assert.equal(await status(), 401, path);
        assert.equal(await status(tokens.fan1), 403, path);
        assert.equal(await status(tokens.admin), 403, path);
        assert.ok([200, 201].includes(await status(tokens.manager)), path);
      }
    });

    it('lets anyone read which seats are reserved, without saying by whom', async () => {
      for (const token of [undefined, tokens.fan1, tokens.manager, tokens.admin]) {
        const { status, body } = await call('GET', '/matches/3/seats', { token });
        assert.equal(status, 200);
        // Only labels: seats of both fans, with nothing to tell them apart.
        assert.deepEqual(body, ['C5', 'C6', 'C7']);
      }
      const other = (id: number) => call('GET', `/matches/${id}/seats`);
      assert.deepEqual((await other(5)).body, []);
      assert.equal((await other(99)).status, 404);
    });

    it('lets nobody change part of a match, which would skip the checks', async () => {
      const { status } = await call('PATCH', '/matches/5', {
        token: tokens.manager,
        body: { stadiumId: 1 },
      });
      assert.equal(status, 403);
    });

    it('lets only administrators list users, without password hashes', async () => {
      const { status, body, text } = await call('GET', '/users', { token: tokens.admin });
      assert.equal(status, 200);
      assert.equal(body.length, 4);
      assert.ok(!text.includes('passwordHash'));
      assert.equal((await call('GET', '/users', { token: tokens.fan1 })).status, 403);
      assert.equal((await call('GET', '/users', { token: tokens.manager })).status, 403);
    });

    it('lets fans read only their own user record', async () => {
      const own = await call('GET', '/users/3', { token: tokens.fan1 });
      assert.equal(own.status, 200);
      assert.ok(!own.text.includes('passwordHash'));
      assert.equal((await call('GET', '/users/4', { token: tokens.fan1 })).status, 403);
    });

    it('lets fans read only their own reservations, whatever they ask for', async () => {
      const { body } = await call('GET', '/reservations?userId=4', { token: tokens.fan1 });
      assert.deepEqual([...new Set(body.map((r: { userId: number }) => r.userId))], [3]);
      assert.equal((await call('GET', '/reservations/1', { token: tokens.fan1 })).status, 200);
      assert.equal((await call('GET', '/reservations/4', { token: tokens.fan1 })).status, 404);
      assert.equal((await call('GET', '/reservations')).status, 401);
    });

    it('closes every other route', async () => {
      const attempts: [string, string][] = [
        ['PUT', '/reservations/3'],
        ['PATCH', '/reservations/3'],
        ['DELETE', '/reservations'],
        ['POST', '/matches/5/reservations'],
        ['PATCH', '/users/3'],
        ['DELETE', '/users/4'],
        ['DELETE', '/matches/1'],
        ['POST', '/teams'],
        ['GET', '/matches/3/reservations'],
        ['GET', '/users/4/reservations'],
        ['GET', '/USERS/4/'],
        ['GET', '/db'],
      ];
      const before = JSON.stringify(data);
      for (const [method, path] of attempts) {
        for (const token of [undefined, tokens.fan1]) {
          const { status } = await call(method, path, {
            token,
            body: method === 'GET' ? undefined : { role: 'administrator' },
          });
          assert.ok([401, 403, 404].includes(status), `${method} ${path} gave ${status}`);
        }
      }
      assert.equal(JSON.stringify(data), before);
    });

    it('does not leak reservations or users through JSON Server relations', async () => {
      for (const query of ['_embed=reservations', '_embed[]=reservations', '_expand=user']) {
        for (const path of ['/matches', '/matches/3']) {
          const { text } = await call('GET', `${path}?${query}`);
          assert.ok(!text.includes('ticketNumber') && !text.includes('passwordHash'), query);
        }
      }
    });
  });
});
