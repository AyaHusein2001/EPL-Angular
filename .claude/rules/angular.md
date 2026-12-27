---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.html'
---

# Angular code

- Standalone components, signals, `inject()`, `input()`/`output()`, `@if`/`@for`. No NgModules, constructor injection or `*ngIf`.
- Services use `@Service()`. File names have no role suffix: `match-list.ts` with class `MatchList`. Models keep `.model.ts`.
- Members used only by the template are `protected`; injected services are `private readonly`.
- Pages are lazy loaded from `<feature>.routes.ts`, and every page route has a `title`. Replace the `ComingSoon` placeholder when building the real page.
- Protect routes with `authGuard`, `guestGuard` or `roleGuard` with `data: { roles: ['fan'] satisfies Role[] }`. Add new protected pages to the access test in `app.spec.ts`.
- Components make no HTTP calls. Put them in a typed service that uses `API_URL`. No `any`.
- Pages that load data need loading, empty and error states.
- The shell provides `<main>` and the page container, so a page starts with its `<h1>`.
- Import between folders with `@core/`, `@shared/` and `@features/`; use relative paths inside a feature.
- Comments explain why, not what.
