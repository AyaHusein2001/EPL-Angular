import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSeed } from './seed.ts';

export const DB_FILE = fileURLToPath(new URL('./db.json', import.meta.url));

export function resetDb(): void {
  writeFileSync(DB_FILE, JSON.stringify(createSeed(new Date()), null, 2) + '\n');
  console.log(`Seed data restored in ${DB_FILE}`);
}

if (import.meta.main) resetDb();
