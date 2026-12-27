---
name: epl-check
description: Check this project before calling work done. Runs build, app tests, server tests, lint and formatting in parallel, and can drive the real app with its API in headless Chrome. Use after any code change and for any "does it really work" question.
---

# Check the project

## 1. All checks

```bash
.claude/skills/epl-check/checks.sh
```

Runs everything in parallel, in about 10 seconds, and prints details only for what failed. Fix the cause of a failure; do not loosen a test or a lint rule to get past it.

## 2. In the browser

Do this for anything the user can see or click. It serves the production build in `dist/` with a private in-memory API, so run the checks first. It does not touch the user's servers or `db.json`. The data is a fresh seed on every run (`server/seed.ts`).

Write a scenario in the scratchpad, not in the repo:

```js
export default async ({ go, ev, shot, signIn, contrast }) => {
  await signIn('fan1'); // admin, manager, fan1 or fan2; signIn(null) signs out
  await go('/matches', 360); // path, width, height
  console.log(await ev(`document.querySelector('h1').innerText`));
  console.log(await contrast()); // text below WCAG AA; should be []
  await shot('matches-360.png');
};
```

```bash
node .claude/skills/epl-check/browser.mjs <scenario.mjs> <folder for screenshots>
```

The scenario also gets `send` (a raw Chrome DevTools command, for real key presses or a full-page screenshot), `sleep` and `base` (the address; the API is at `base + '/api'`). A run stops after 60 seconds.

Look at the screenshots. Check 360 and 1280 px, and that `document.documentElement.scrollWidth` is not wider than the window. `contrast()` treats transparent layers as absent, so check those by eye. Page errors are printed as `PAGE ERROR`; explain each one.
