---
paths:
  - 'server/**'
---

# Local API

- Access is closed by default. JSON Server's own router exposes everything, so open each route explicitly in `server/app.ts`, with `signedIn` and `allow(...)` unless the ticket makes it public, and add it to the README table.
- Users and reservations have their own handlers. Never pass them to JSON Server's router, and send users only through `toPublicUser`.
- Handlers live in a file per area (`matches.ts`, `stadiums.ts`) and receive a small store from `app.ts`. They never touch JSON Server directly.
- Never return a reservation, or who made it, from a public or manager route. Send seat labels only.
- Take the user from `currentUser(res)`, never from the request body or the token's role.
- Copy accepted fields one by one. Never save a request body as it came.
- Check and write in one synchronous step with no `await` between them, so two requests cannot both win.
- Errors are `{ "message": "..." }`: 400 invalid, 401 not signed in, 403 not allowed, 404 missing or not yours, 409 conflict.
- Take shared rules from `src/app/shared`, for example `match-rules.ts`. Those files run in Node too, so they cannot use Angular or path aliases.
- Node runs these TypeScript files directly: use `.ts` in relative imports, `import type` for types, and no enums or parameter properties.
