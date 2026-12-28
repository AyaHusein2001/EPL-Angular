---
paths:
  - 'src/**/*.ts'
  - 'src/**/*.html'
---

# Angular code

- Standalone components, signals, `inject()`, `input()`/`output()`, `@if`/`@for`. No NgModules, constructor injection or `*ngIf`.
- Services use `@Service()`. File names have no role suffix: `match-list.ts` with class `MatchList`. Data models keep `.model.ts`; helpers beside them do not (`seat.ts`, `match-schedule.ts`).
- Members used only by the template are `protected`; injected services are `private readonly`.
- Pages are lazy loaded from `<feature>.routes.ts`, and every page route has a `title`. Replace the `ComingSoon` placeholder when building the real page.
- Protect routes with `authGuard`, `guestGuard` or `roleGuard` with `data: { roles: ['fan'] satisfies Role[] }`. Add new protected pages to the access test in `app.spec.ts`.
- Components make no HTTP calls. Put them in a typed service that uses `API_URL`. No `any`.
- Load page data with `resource` and the `core/api` services, which return promises and an empty array when a list has no data, and read `value()` only after `hasValue()`, because it throws after an error. `match-page.ts` is the example to follow.
- Pages that load data need loading (`role="status"`), empty and error (`role="alert"`) states. "Try again" disappears while loading, so move focus to a heading with `tabindex="-1"`.
- Read an id from the URL as an input: `protected readonly id = input<number | undefined, string | undefined>(undefined, { transform: parseId })`, with `parseId` from `@shared/parse-id`. The router binds it because of `withComponentInputBinding()`, so tests need it in their `provideRouter` too. A bad id and a 404 show the same not-found message.
- Query parameters are inputs too, named like the parameter (`team` for `?team=3`), as a plain `string | undefined`; no `alias`, because the lint forbids it, so give a computed that cleans the value another name. Only guards, which are not components, read `route.queryParamMap`.
- Forms are signal forms (`form()`, `[formField]`, `[formRoot]` with a `submission` action). Put cross-field and shared rules in `@shared/validators/field-validators`. Return a server error from the action as `{ kind, fieldTree }`.
- When saving, disable submit while the request runs and show the server's message for 400, 404 and 409.
- Forms that can lose work implement `HasUnsavedChanges`, use `unsavedChangesGuard`, and handle `beforeunload`.
- Reuse what is in `shared/ui`: `MatchRow`, `MatchPhaseBadge`, `SeatMap`, `ConfirmDialog`. They take inputs and make no HTTP calls.
- The shell provides `<main>` and the page container, so a page starts with its `<h1>`.
- Import between folders with `@core/`, `@shared/` and `@features/`; use relative paths inside a feature.
- Comments explain why, not what.
