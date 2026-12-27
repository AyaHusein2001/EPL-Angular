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
  return { status: response.status, text, body: JSON.parse(text) };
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
        assert.equal((await call('GET', path)).status, 200, path);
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

    it('lets only managers read which seats are reserved, without saying by whom', async () => {
      const read = (token?: string) => call('GET', '/matches/3/seats', { token });
      assert.equal((await read()).status, 401);
      assert.equal((await read(tokens.fan1)).status, 403);
      assert.equal((await read(tokens.admin)).status, 403);
      assert.deepEqual((await read(tokens.manager)).body, ['C5', 'C6', 'C7']);
      const other = (id: number) => call('GET', `/matches/${id}/seats`, { token: tokens.manager });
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
        ['POST', '/reservations'],
        ['DELETE', '/reservations/1'],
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
