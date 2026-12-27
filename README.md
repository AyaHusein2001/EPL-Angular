# EPL-Angular

Match reservation system for the 2027 Egyptian Premier League season, built with Angular.

## Getting started

Requires Node.js 24.15 or later in the 24.x line.

```bash
npm install
npm start        # http://localhost:4200
```

| Command                | Purpose                       |
| ---------------------- | ----------------------------- |
| `npm run build`        | Production build into `dist/` |
| `npm test`             | Unit tests (Vitest)           |
| `npm run lint`         | ESLint                        |
| `npm run format`       | Format with Prettier          |
| `npm run format:check` | Check formatting only         |

## Project structure

```text
src/
  app/
    core/        App-wide code: auth, config, guards, interceptors, layout
    shared/      Reusable code with no app state: ui, validators, models
    features/    One folder per area: home, auth, matches, stadiums,
                 reservations, profile, admin
  environments/  Build-time settings, such as the API URL
```

- Imports go one way: `features` → `core` → `shared`. Features do not import each other. ESLint enforces this.
- Use the `@core/*`, `@shared/*` and `@features/*` aliases between folders, and relative paths inside a feature.
- Load feature pages lazily from the routes.
- Inject `API_URL` from `@core/config/api-url` for the API address. Do not import the environment files in features.
- File names follow the current Angular style guide: `match-list.ts`, not `match-list.component.ts`.
