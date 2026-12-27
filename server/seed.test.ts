import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { compareSync } from 'bcryptjs';
import { crestPath } from '../src/app/shared/models/team-crest.ts';
import { cairoDateTime } from './cairo-time.ts';
import { createSeed, DEMO_PASSWORD } from './seed.ts';

const HOUR = 60 * 60 * 1000;
const now = new Date('2027-01-05T09:00:00Z');
const seed = createSeed(now);
const hoursAway = (kickoff: string, from = now) => (Date.parse(kickoff) - from.getTime()) / HOUR;

describe('seed', () => {
  it('has exactly 18 different teams', () => {
    assert.equal(seed.teams.length, 18);
    assert.equal(new Set(seed.teams.map((team) => team.name)).size, 18);
  });

  it('has a crest for every team', () => {
    for (const { name } of seed.teams) {
      assert.ok(existsSync(new URL(`../public/${crestPath(name)}`, import.meta.url)), name);
    }
  });

  it('has one administrator, one manager and two fans, all approved', () => {
    assert.deepEqual(
      seed.users.map((user) => user.role),
      ['administrator', 'manager', 'fan', 'fan'],
    );
    assert.ok(seed.users.every((user) => user.status === 'approved'));
  });

  it('stores passwords hashed', () => {
    assert.ok(!JSON.stringify(seed).includes(DEMO_PASSWORD));
    assert.ok(seed.users.every((user) => compareSync(DEMO_PASSWORD, user.passwordHash)));
  });

  it('has a finished, a soon and a later match whatever time it is reset', () => {
    for (let hour = 0; hour < 24; hour++) {
      const resetAt = new Date(now.getTime() + hour * HOUR);
      const hours = createSeed(resetAt).matches.map((match) => hoursAway(match.kickoff, resetAt));
      assert.ok(hours.some((h) => h < -3));
      assert.ok(hours.some((h) => h > 0 && h < 72));
      assert.ok(hours.some((h) => h > 72));
    }
  });

  it('has two upcoming matches less than 2 hours apart, in different stadiums', () => {
    const upcoming = seed.matches.filter((match) => hoursAway(match.kickoff) > 72);
    const pairs = upcoming.flatMap((a) =>
      upcoming
        .filter((b) => b.id > a.id)
        .filter((b) => Math.abs(hoursAway(a.kickoff) - hoursAway(b.kickoff)) < 2)
        .map((b) => [a, b]),
    );
    assert.equal(pairs.length, 1);
    assert.notEqual(pairs[0][0].stadiumId, pairs[0][1].stadiumId);
  });

  it('has valid matches', () => {
    const teams = new Set(seed.teams.map((team) => team.id));
    const stadiums = new Set(seed.stadiums.map((stadium) => stadium.id));
    for (const match of seed.matches) {
      assert.match(match.kickoff, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/);
      assert.notEqual(match.homeTeamId, match.awayTeamId);
      assert.ok(teams.has(match.homeTeamId) && teams.has(match.awayTeamId));
      assert.ok(stadiums.has(match.stadiumId));
      assert.equal(new Set([match.mainReferee, ...match.linesmen]).size, 3);
    }
  });

  it('has reservations by fans for real seats, with no seat taken twice', () => {
    const taken = new Set<string>();
    for (const { userId, matchId, seats } of seed.reservations) {
      assert.equal(seed.users.find((user) => user.id === userId)?.role, 'fan');
      const match = seed.matches.find(({ id }) => id === matchId)!;
      const stadium = seed.stadiums.find(({ id }) => id === match.stadiumId)!;
      for (const seat of seats) {
        const row = seat.charCodeAt(0) - 'A'.charCodeAt(0) + 1;
        const number = Number(seat.slice(1));
        assert.ok(row >= 1 && row <= stadium.rows && number >= 1 && number <= stadium.seatsPerRow);
        assert.ok(!taken.has(`${matchId}-${seat}`));
        taken.add(`${matchId}-${seat}`);
      }
    }
  });
});

describe('cairoDateTime', () => {
  it('uses the winter and summer offsets', () => {
    assert.equal(cairoDateTime(now, 0, '20:00'), '2027-01-05T20:00:00+02:00');
    assert.equal(
      cairoDateTime(new Date('2027-07-05T09:00:00Z'), 0, '20:00'),
      '2027-07-05T20:00:00+03:00',
    );
  });

  it('counts days from the date in Cairo, not in UTC', () => {
    assert.equal(
      cairoDateTime(new Date('2027-01-05T23:00:00Z'), 1, '20:00'),
      '2027-01-07T20:00:00+02:00',
    );
  });
});
