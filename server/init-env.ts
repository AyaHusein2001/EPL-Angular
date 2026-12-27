import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env', import.meta.url));

if (existsSync(file)) {
  console.log('.env already exists, so nothing was changed.');
} else {
  writeFileSync(file, `JWT_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 });
  console.log('Created .env with a new JWT secret.');
}
