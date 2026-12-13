# Fracture Fest 2.1.0 · All Modes

Based on the complete 2.0.0 project at `7491a92`. The owner publishes to the [existing ChatGPT Site](https://fracture-fest.markjrogers92.chatgpt.site). Keep the public URL and local saves intact. No save migration or asset changes.

## What changed

Open **All modes** beside Crash Arcade, Safety Trials or Career. The same 14 entries appear in the same order on every tab. Choose a game directly or open its setup. Hall of Shame and FF TV have their own shortcuts at the bottom. Iron Patient still requires a Civic Center Steps medal.

Four independent reviews covered finding modes, small screens, input and visual clutter. The old list changed with the tab and disappeared in Career. In landscape the main launch action competed with the list and important choices fell below the fold.

- The picker uses short descriptions, one accent per group, simple dividers and a single selected tab. It hides competing launch and promotion controls while open. Short landscape displays use four columns.
- Opening a setup and backing out preserves the previous tab, course and focus. Launching commits the correct mode. Lane Party goes straight to bowling setup. Skill Run offers a course selector.
- Start cannot launch the underlying game from the picker. Back unwinds the active panel first.

## Source map

- `src/59x-premiere.js` builds the groups and setup dialogs and handles their layout. `src/00-head.html` holds the title structure and shared styles.
- `src/59r-home.js` and `src/60-game.js` coordinate menus, return state and input. The individual mode handlers route launches and restore focus.
- Rebuild with `npm run build`. Only `dist/index.html` and `dist/game.js` changed in the hosted package. Verify all 338 files with `sha256sum -c WEB-SHA256.txt`.

## Verification

- `node --test tools/tests/*.test.mjs` passed 133 of 133 tests.
- `node tools/tests/all-modes.js` passed across seven viewport sizes from 320×568 through 1280×720, including three landscape phones. It checked all three tabs, 45 open and cancel paths, seven launches from other tabs, bowling setup and simulated controller behavior.
- `node tools/tests/web-build.js` passed on the packaged site, including a run to the report, 51 sounds and late-loading models. A separate rebuild reproduced the offline page and web files byte for byte.
- `node tools/tests/menus.js title` passed, including keyboard and controller actions, accessible names and a 720p title with no vertical scrolling.
- Focused Iron Patient retry and Skill Run checks passed during development. Screenshots were inspected at phone and desktop sizes.
- Testing used software-rendered Chromium with emulated viewports. Physical controllers, iOS Safari and a real Mac remain unchecked. The full historical browser suite was not run.
