import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSeed } from './seed.ts';

const file = fileURLToPath(new URL('./db.json', import.meta.url));

writeFileSync(file, JSON.stringify(createSeed(new Date()), null, 2) + '\n');
console.log(`Seed data restored in ${file}`);
