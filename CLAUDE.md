# EPL-Angular

Match reservation system for the 2027 Egyptian Premier League: Angular 22 app in `src/`, local JSON Server API in `server/`. Setup, commands, folder structure, demo accounts and the API access table are in [README.md](README.md); read it before changing any of those, and keep it up to date.

## How we work

- Work comes from tickets named `EPL-01` to `EPL-32`. Use the `epl-ticket` skill to implement one and the `epl-check` skill before calling anything done.
- One branch per ticket, from an up-to-date `main`: `feature/EPL-09-login-page`. Other work uses `chore/...`.
- Commit messages: `EPL-09: Build the login page`. No co-author or "Generated with" lines, in commits or pull requests.
- Finish and report first, then ask before committing, pushing or merging. `main` is updated by fast-forward only.
- Stay inside the ticket. If something belongs to a later ticket, leave it and say so.

## Architecture

- Imports go `features` → `core` → `shared`, enforced by ESLint. Features never import each other: move shared code to `shared/` or `core/`.
- The server decides; the client only shapes the UI. Every rule about access, seats, dates or cancellation must be enforced in `server/`, even if the page also checks it.
- Session state lives in `Auth` (`core/auth/auth.ts`). Nothing else reads the token or the storage.
- The interceptors already handle 401, 403, network and 5xx errors. Features handle 400, 404 and 409.
- Data models in `src/app/shared/models` and rules in `src/app/shared/validators/*-rules.ts` are shared with the server. Change them in one place, and use them in both the form and the API.
- Matches, teams, stadiums and reservations are read and written through the services in `core/api`. The API does not join records; `MatchApi` adds the teams and stadium.
- A match is `upcoming`, `in progress` or `finished` according to `matchPhase`. Use it instead of comparing the kick-off with the current time yourself.

## Easy to get wrong

- Dates are ISO 8601 with a time zone and are shown in Cairo time with the `cairoDate` pipe. Angular's `DatePipe` is wrong during Egyptian summer time.
- Kick-off texts can have different offsets, so compare them with `Date.parse`, never as text. Turn typed dates into ISO with `cairoToIso`.
- Seed match dates are relative to the day of the reset, so never hard-code a seeded date.
- The API keeps `db.json` in memory. Restart it after `npm run db:reset`.
- The user often has `npm start` (port 4200) and `npm run start:api` (port 3000) running. Use other ports, and do not reset or edit their `server/db.json` for a test.
- Pages not built yet show `ComingSoon`. Check the routes before assuming a page exists.
- Never commit `.env` or `server/db.json`.
