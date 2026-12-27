---
paths:
  - '**/*.spec.ts'
  - 'server/**/*.test.ts'
---

# Tests

- App tests use Vitest through `ng test` (`*.spec.ts`). Server tests use `node:test` (`*.test.ts`).
- Test behaviour through the page, the router or HTTP, not private members. Use Material harnesses for Material controls.
- Sign in with `signInAs(role)` from `src/testing/session.ts` before `Auth` is created, and clear `localStorage` afterwards.
- Replace the services in `core/api` with `vi.fn` mocks in page tests; test their requests in `api.spec.ts`.
- For anything that depends on the time, fake only the date: `vi.useFakeTimers({ toFake: ['Date'] })`, then `vi.setSystemTime(...)`. Restore it afterwards.
- Keyboard tests need the fixture in `document.body`, or focus does not move.
- Server tests call the real app over HTTP with in-memory seed data. For each protected route, test no token, the wrong role and the right role.
- Cover each acceptance criterion, plus the case where the rule must refuse.
