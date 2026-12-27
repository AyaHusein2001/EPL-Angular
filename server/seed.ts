import { hashSync } from 'bcryptjs';
import { cairoDateTime } from './cairo-time.ts';
import type { Database } from './db.model.ts';

/** Password of every seeded account. For local demos only. */
export const DEMO_PASSWORD = 'Demo@2027';
const DEMO_PASSWORD_HASH = hashSync(DEMO_PASSWORD, 10);

const TEAMS = [
  'Al Ahly',
  'Zamalek',
  'Pyramids',
  'Al Masry',
  'Ismaily',
  'Al Ittihad Alexandria',
  'Smouha',
  'ENPPI',
  'Ceramica Cleopatra',
  'National Bank of Egypt',
  'Modern Sport',
  'ZED',
  'El Gouna',
  'Ghazl El Mahalla',
  'Petrojet',
  'Haras El Hodoud',
  "Tala'ea El Gaish",
  'Al Mokawloon Al Arab',
];

const STADIUMS = [
  { name: 'Cairo International Stadium', city: 'Cairo', rows: 10, seatsPerRow: 20 },
  { name: 'Borg El Arab Stadium', city: 'Alexandria', rows: 12, seatsPerRow: 24 },
  { name: 'Al Salam Stadium', city: 'Cairo', rows: 6, seatsPerRow: 12 },
  { name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 },
  { name: 'Ismailia Stadium', city: 'Ismailia', rows: 8, seatsPerRow: 14 },
];

// Invented names, so no real official is tied to a made-up match.
const OFFICIALS: [referee: string, linesman1: string, linesman2: string][] = [
  ['Karim Mansour', 'Tarek Adel', 'Hany Fouad'],
  ['Sherif Nabil', 'Amr Shawky', 'Wael Samir'],
  ['Hossam Radwan', 'Ehab Lotfy', 'Nader Zaki'],
];

/** Fixtures as [days from today, Cairo kick-off, home team, away team, stadium]. IDs start at 1. */
const FIXTURES: [number, string, number, number, number][] = [
  // Finished
  [-14, '17:00', 3, 8, 3],
  [-7, '20:00', 1, 4, 1],
  // Within 3 days: too late to cancel
  [2, '20:00', 2, 5, 1],
  // Overlapping: 90 minutes apart on the same day
  [10, '17:00', 1, 7, 2],
  [10, '18:30', 3, 9, 3],
  // Further away
  [17, '20:00', 6, 10, 2],
  [18, '17:00', 11, 12, 3],
  [24, '17:00', 5, 13, 5],
  [25, '20:00', 14, 15, 4],
  [31, '17:00', 16, 17, 2],
  [38, '20:00', 18, 4, 3],
  [45, '20:00', 1, 2, 1],
];

/** Builds the starting data. Match dates are relative to `now`, so the demo never goes stale. */
export function createSeed(now: Date): Database {
  const account = { status: 'approved', passwordHash: DEMO_PASSWORD_HASH } as const;

  return {
    users: [
      {
        id: 1,
        username: 'admin',
        firstName: 'Mona',
        lastName: 'Farouk',
        birthDate: '1985-03-12',
        gender: 'female',
        city: 'Cairo',
        email: 'admin@example.com',
        role: 'administrator',
        ...account,
      },
      {
        id: 2,
        username: 'manager',
        firstName: 'Omar',
        lastName: 'Hegazy',
        birthDate: '1988-09-25',
        gender: 'male',
        city: 'Giza',
        address: '12 Tahrir Street, Dokki',
        email: 'manager@example.com',
        role: 'manager',
        ...account,
      },
      {
        id: 3,
        username: 'fan1',
        firstName: 'Salma',
        lastName: 'Adel',
        birthDate: '1999-06-04',
        gender: 'female',
        city: 'Alexandria',
        address: '5 Corniche Road, Sidi Gaber',
        email: 'fan1@example.com',
        role: 'fan',
        ...account,
      },
      {
        id: 4,
        username: 'fan2',
        firstName: 'Youssef',
        lastName: 'Kamal',
        birthDate: '2001-11-18',
        gender: 'male',
        city: 'Ismailia',
        email: 'fan2@example.com',
        role: 'fan',
        ...account,
      },
    ],
    teams: TEAMS.map((name, index) => ({ id: index + 1, name })),
    stadiums: STADIUMS.map((stadium, index) => ({ id: index + 1, ...stadium })),
    matches: FIXTURES.map(([days, time, homeTeamId, awayTeamId, stadiumId], index) => {
      const [mainReferee, ...linesmen] = OFFICIALS[index % OFFICIALS.length];
      return {
        id: index + 1,
        homeTeamId,
        awayTeamId,
        stadiumId,
        kickoff: cairoDateTime(now, days, time),
        mainReferee,
        linesmen,
      };
    }),
    // fan1 has a past match, one too close to cancel, and one of the overlapping pair.
    reservations: [
      { userId: 3, matchId: 2, seats: ['A1', 'A2'], daysAgo: 12 },
      { userId: 3, matchId: 3, seats: ['C5'], daysAgo: 6 },
      { userId: 3, matchId: 4, seats: ['B7', 'B8', 'B9'], daysAgo: 3 },
      { userId: 4, matchId: 3, seats: ['C6', 'C7'], daysAgo: 5 },
      { userId: 4, matchId: 12, seats: ['A10'], daysAgo: 1 },
    ].map(({ daysAgo, ...reservation }, index) => ({
      id: index + 1,
      ticketNumber: `EPL-SEED-${String(index + 1).padStart(4, '0')}`,
      ...reservation,
      createdAt: cairoDateTime(now, -daysAgo, '12:00'),
    })),
  };
}
