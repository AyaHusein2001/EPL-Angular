# EPL-Angular

A match reservation system for the 2027 Egyptian Premier League season. Fans browse matches, choose their seats on a live map of the stadium's VIP lounge and get a ticket number. Managers run the fixtures, and administrators approve the accounts.

Built with Angular 22, Angular Material and Tailwind CSS, with a local REST API on JSON Server and Express that signs users in with JWT.

> This is a demo project. No real tickets are sold and no payment is taken.

![Home page with the stadium banner and the next matches](docs/screenshots/home.webp)

| Choose seats                                                                         | My reservations                                                               |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| ![Seat map with vacant, reserved and selected seats](docs/screenshots/seat-map.webp) | ![Reservations shown as paper tickets](docs/screenshots/my-reservations.webp) |

<details>
<summary>More: the match list</summary>

![Match list with filters for team, stadium and date](docs/screenshots/matches.webp)

</details>

## Features

| Role              | What they can do                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Visitor**       | Browse and filter matches, see match details and vacant seats, register as a fan or a manager                       |
| **Fan**           | Reserve one or more seats, go through a simulated payment, see their tickets, cancel up to 72 hours before kick-off |
| **Manager**       | Add and edit matches, add stadiums and set the size of their VIP lounge, see seat status                            |
| **Administrator** | Approve new accounts, search and remove users                                                                       |

Every signed-in user can also edit their profile, photo and password.

How it behaves:

- **No double booking.** The API reserves all the chosen seats or none, and names the ones that were just taken.
- **Live seats.** An open seat map updates every 3 seconds.
- **No clashing matches.** A fan cannot reserve two matches that kick off less than 2 hours apart.
- **Rules live on the server.** The API enforces every rule about access, seats and dates. The forms use the same rule files, so both always agree.
- **Cairo time everywhere,** including Egyptian summer time.

## Tech stack

| Area    | Tools                                                     |
| ------- | --------------------------------------------------------- |
| App     | Angular 22, TypeScript, RxJS, signals, lazy-loaded routes |
| Design  | Angular Material, Tailwind CSS 4                          |
| API     | JSON Server, Express, JWT, bcrypt                         |
| Tests   | Vitest for the app, the Node.js test runner for the API   |
| Quality | ESLint, Prettier, Husky, lint-staged                      |

## Getting started

You need [Node.js](https://nodejs.org) 24.15 or later in the 24.x line.

```bash
git clone https://github.com/AyaHusein2001/EPL-Angular.git
cd EPL-Angular
npm install
npm run env:init     # once: creates .env with a random JWT secret
npm run start:api    # API at http://localhost:3000
```

Then, in a second terminal:

```bash
npm start            # app at http://localhost:4200
```

Open <http://localhost:4200> and log in with a demo account. The password is `Demo@2027` for all of them:

| Username  | Role          |
| --------- | ------------- |
| `admin`   | Administrator |
| `manager` | Manager       |
| `fan1`    | Fan           |
| `fan2`    | Fan           |

They are for local demos only. An account you register yourself can log in after `admin` approves it.

## Commands

| Command                | Purpose                                         |
| ---------------------- | ----------------------------------------------- |
| `npm start`            | Run the app in development mode                 |
| `npm run start:api`    | Run the API                                     |
| `npm run build`        | Production build into `dist/`                   |
| `npm test`             | Unit tests of the app (Vitest)                  |
| `npm run test:server`  | Type check and test the server code             |
| `npm run db:reset`     | Restore the seed data; restart the API after it |
| `npm run lint`         | ESLint                                          |
| `npm run format`       | Format with Prettier                            |
| `npm run format:check` | Check formatting only                           |

The production build calls the API at `/api` on its own address, so the server that hosts it must pass `/api` on to the API.

## Deploying

The app is two parts: the Angular build goes on [Vercel](https://vercel.com) and the API goes on [Render](https://render.com), both on their free plans. Vercel cannot host the API, because it keeps `db.json` as a file and runs no long-lived server.

- **API (Render):** `render.yaml` describes the service. Create it with **New > Blueprint** and pick this repository. Render generates `JWT_SECRET`, sets `HOST=0.0.0.0` so the API accepts outside connections, and starts `npm run start:api`. Each restart creates a fresh `db.json` from the seed, so registrations and reservations do not last. On the free plan the service sleeps after about 15 minutes without a request, and the first request afterwards takes up to a minute.
- **App (Vercel):** import the repository; Vercel detects Angular. `vercel.json` sends `/api/*` to the Render service and every other path to `index.html`, so the build's `apiUrl: '/api'` works without CORS. If Render gives the service another address than `https://epl-api-036b.onrender.com`, change it in `vercel.json`.

## Git hooks

`npm install` sets up [Husky](https://typicode.github.io/husky/), which runs checks for you:

- **On commit:** ESLint and Prettier fix the staged files. The commit stops if a problem cannot be fixed.
- **On push:** all tests and a production build must pass.

## Project structure

```text
src/
  app/
    core/        App-wide code: api, auth, config, guards, interceptors, layout
    shared/      Reusable code with no app state: ui, pipes, validators, models
    features/    One folder per area: home, auth, matches, stadiums,
                 reservations, profile, admin
  environments/  Build-time settings, such as the API URL
server/          Local API: JSON Server with JWT login, and its seed data
```

### Conventions

- Imports go one way: `features` → `core` → `shared`. Features do not import each other. ESLint enforces this.
- Use the `@core/*`, `@shared/*` and `@features/*` aliases between folders, and relative paths inside a feature.
- Each feature has a `<feature>.routes.ts` file, lazy loaded from `app.routes.ts`. Give every page route a `title`; the app name is added to it automatically.
- The app shell supplies the page container and the `<main>` element, so pages start with an `<h1>`.
- Inject `API_URL` from `@core/config/api-url` for the API address. Do not import the environment files in features.
- Read and write matches, teams and stadiums through `MatchApi`, `TeamApi` and `StadiumApi` in `@core/api`. Match reads already include the teams and the stadium. `ReservationApi` reads, creates and cancels the fan's own reservations. `UserApi` lists, approves and removes users for administrators, and reads and updates the user's own profile. `LiveSeats` follows the reserved seats of a match while a page is open. Components never call `HttpClient`.
- Rules for personal data (password strength, email, birth date, governorates) are in `shared/validators/account-rules.ts`, which the forms and the API both use.
- Rules for matches (future kick-off, three different officials) are in `shared/validators/match-rules.ts`, also used by both.
- Rules for stadiums (at most 20 rows of 30 seats) are in `shared/validators/stadium-rules.ts`, also used by both.
- Turn a date and time typed by the user into ISO 8601 with `cairoToIso` from `shared/models/cairo-time.ts`. It is always read as Cairo time.
- Read the signed-in user from the signals on `Auth` in `@core/auth/auth`. Nothing else should read or write the stored session.
- Protect routes with `authGuard` (any signed-in user), `guestGuard` or `roleGuard`, which reads `data.roles`. Guards only shape the UI; the API enforces access.
- Show the seats of a VIP lounge with `SeatMap` from `@shared/ui/seat-map`, with `viewOnly` or `[(selected)]`. Seats are labels such as `B12`; build them with `seatLabel` from `shared/models/seat.ts`.
- Show a team's crest with `TeamCrest`, or both teams of a match with `MatchCrests`. Lists of matches use `MatchRow`. The picture is found by the team's name in `public/crests` (see `shared/models/team-crest.ts`), so a new team needs a file there. JSON Server serves `public` as well, so never give a folder there the name of an API route, such as `teams`. Show a user with `Avatar`: their photo, or their initials. Use `Icon` for line icons, such as those in the navigation (`nav-links.ts`).
- For a date, use Material's date picker with `provideIsoDates()` from `@shared/dates/iso-dates` in the component's `providers`. The field shows `DD/MM/YYYY` and its value is a `YYYY-MM-DD` text, never a `Date`.
- The seat selection at `/matches/:id/reserve` is a dialog over the match page. `ReserveDialog` opens it for as long as its route is active, so refresh, Back and links to it work. Do the same for any dialog that needs an address.
- To ask before leaving a page with unsaved changes, add `unsavedChangesGuard` from `@core/guards/unsaved-changes` to the route's `canDeactivate`. For any other question, open `ConfirmDialog` from `@shared/ui/confirm-dialog`.
- HTTP interceptors add the token and show a message for 401, 403, connection and server errors. Features handle only what is specific to them, such as 400, 404 and 409. Requests the user did not start, such as polls, set `BACKGROUND_REQUEST` so connection and server errors stay silent.
- File names follow the current Angular style guide: `match-list.ts`, not `match-list.component.ts`.

## Seed data

The API creates `server/db.json` the first time it starts. `npm run db:reset` restores it, replacing any changes. The file is not committed.

Match dates are set relative to the day you run it, so there is always a finished match, one within 3 days, later ones and two that overlap. Run it again when the dates feel old, and restart the API afterwards, because it keeps the data in memory.

The demo accounts are listed in [Getting started](#getting-started).

Match dates are stored as ISO 8601 with a time zone. Show them with the `cairoDate` pipe, which handles Egyptian summer time.

## API

Everything is closed unless [server/app.ts](server/app.ts) opens it. Errors are returned as `{ "message": "..." }`. Creating or updating a match, or adding a stadium, returns 400 when it breaks a rule. Adding a stadium returns 409 when its name is in use. Updating a match returns 409 when the match is finished, or when its stadium would change after seats are reserved.

`POST /reservations` takes `{ "matchId": 6, "seats": ["B7", "B8"] }` and reserves all the seats or none. It returns 400 for an unknown match, or for seats that are missing, listed twice or outside the lounge, and 409 in these cases:

- A seat is taken: `takenSeats` lists the taken ones.
- The fan has a reservation for another match that kicks off less than 2 hours before or after: `conflictingReservation` holds it.
- The match has started.

`POST /users/:id/approval` approves a pending account, which can then log in with the role it asked for. It takes no body, returns the user, and returns 404 for an unknown user.

`PUT /users/:id` changes your own first name, last name, birth date, gender, city and address, and returns the user. Send all of them; an address that is left out is removed. Username, email, role and status are ignored. To change the password, add `currentPassword` and `newPassword`. A wrong current password returns 400 with `"field": "currentPassword"`.

`PUT /users/:id/photo` takes `{ "photo": "data:image/jpeg;base64,..." }`, a JPEG, PNG or WebP of up to 60 KB, and `DELETE /users/:id/photo` removes it. Both return the user. The app crops and shrinks the photo before sending it.

`DELETE /users/:id` removes an account and returns 204. Its reservations for upcoming matches are deleted, which frees the seats; older ones are kept. Its token stops working at once. It returns 409 for your own account.

`DELETE /reservations/:id` cancels the whole reservation and returns 204. It returns 409 less than 72 hours before kick-off.

| Route                                               | Who can use it                         |
| --------------------------------------------------- | -------------------------------------- |
| `POST /auth/register`, `POST /auth/login`           | Anyone                                 |
| `GET /matches`, `/teams`, `/stadiums` (and `/:id`)  | Anyone                                 |
| `GET /matches/:id/seats` (labels of reserved seats) | Anyone                                 |
| `POST /matches`, `PUT /matches/:id`                 | Managers                               |
| `POST /stadiums`                                    | Managers                               |
| `GET /users`                                        | Administrators                         |
| `GET /users/:id`                                    | Administrators, or the user themselves |
| `PUT /users/:id`, `PUT`/`DELETE /users/:id/photo`   | The user themselves                    |
| `POST /users/:id/approval`, `DELETE /users/:id`     | Administrators                         |
| `GET /reservations` (and `/:id`)                    | Fans, for their own reservations       |
| `POST /reservations`, `DELETE /reservations/:id`    | Fans, for their own reservations       |

Login returns `{ token, user }`. Send the token as `Authorization: Bearer <token>`. It lasts 2 hours and holds the user id (`sub`), `role` and expiry (`exp`).

## Styling

- **Angular Material** provides the controls: buttons, forms, dialogs, tables and snackbars.
- **Tailwind CSS** handles layout and spacing. Do not use its classes to restyle the inside of a Material control; use Material's `overrides` mixins.
- The theme is defined once in `src/styles.scss`. `src/tailwind.css` maps Tailwind names to it, so `bg-primary` and a Material button use the same colour. Tailwind's default colours, such as `bg-red-500`, are switched off.
- Every page sits on a dark, blurred glass panel (`app.html`) over the stadium photo in `src/styles.scss`. Its scrim keeps text readable over the photo's bright spots, so do not make it lighter. Routes with `data: { standalone: true }`, such as login and registration, fill the window instead, without the header, panel and footer. The panel, header, footer and home banner add `scheme-dark`, which switches every theme colour inside them to its dark version. Cards and detail boxes switch back to white with `scheme-light`; add `text-on-surface` with either one, because text colour is inherited.
- Pair each background with its `on-` text colour, such as `bg-primary-container text-on-primary-container`, to keep contrast at WCAG AA.
- Keep the Tailwind import in the `.css` file. Tailwind v4 does not support Sass.

To change the league colours, regenerate the palette:

```bash
npx ng generate @angular/material:theme-color --primary-color="#00693E" --tertiary-color="#8A6100" --directory=src/styles/ --is-scss=true
```

## Pictures

| Files                              | Source                                                                                                       | Licence                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `public/images/stadium-night.webp` | [Jure Grm, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ma%C4%91unarodni_stadion_u_Kairu.jpg)  | CC0                                                            |
| `public/images/stadium-day.webp`   | [Crosskimo, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cairo_International_Stadium_2019.jpg) | Public domain                                                  |
| `public/crests/*.webp`             | The clubs' articles on English Wikipedia                                                                     | Trademarks of the clubs, not free. For this demo project only. |
