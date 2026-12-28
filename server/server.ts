import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { DB_FILE, resetDb } from './reset-db.ts';

const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));
const MIN_SECRET_LENGTH = 32;

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const jwtSecret = process.env['JWT_SECRET'] ?? '';
if (jwtSecret.length < MIN_SECRET_LENGTH) {
  console.error(
    `JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters. Run "npm run env:init" to create a .env file.`,
  );
  process.exit(1);
}

if (!existsSync(DB_FILE)) resetDb();

const port = Number(process.env['PORT'] ?? 3000);
// Local only unless HOST is set: a hosting service has to reach the API from outside the machine.
const host = process.env['HOST'] ?? 'localhost';
createApp({ data: DB_FILE, jwtSecret, logger: true }).listen(port, host, () => {
  console.log(`API running at http://${host}:${port}`);
});
