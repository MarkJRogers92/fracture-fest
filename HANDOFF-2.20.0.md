# Fracture Fest 2.20.0 · Main Event

[Play](https://markjrogers92.github.io/fracture-fest/) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.19.0.md)

This release streamlines Fracture Fest around its three core pillars (**Crash Arcade**, **Overdrive**, **Career**), refreshes Career with the 2.19 Road Trip venues and Chain Reaction runs, and unifies Arcade controls onto `Space` + arrows (with optional `Shift` Pose). All existing `localStorage` save keys remain compatible.

- **Lean title screen & navigation.** `#mode-picker` now shows `Crash Arcade`, `Overdrive`, `Career` and a compact `Party` button (`#party-open`). The `Safety Trials` tab, `All modes` catalog drawer, top promo tiles (`#overdrivebtn`, Stunt Company, Crash & Rescue), and `Tonight on FF TV` strip are removed from the title UI. `Overdrive` highlights when a saved tour is ready to resume.
- **Daily Shift & course categories.** `Daily Shift` renders once inside Crash Arcade (`#daily-home`), keeping `#dailybtn` unique in the DOM. `#venue-drawer` groups courses under `All`, `Classics`, `Road Trip` (all 17 venues upgraded in 2.19) and `Chain Reaction` (the 6 demolition runs in `#chain-picker`, hiding `After Hours` while active).
- **Stunt Book, Scout & Shop.** `Stunt Book` (`#schoolbtn`) moves directly into `.venue-line`, and `Scout course` (`#pm-scout`) moves into Pause. `Shop` (`src/54-gear.js`) hides the defensive Safety Gear tab and opens straight to the Wardrobe using the shared wallet.
- **ER report loop.** Standard Crash Arcade reports remove the `Rescue rider` / `Save this crash` button and add `Next course ›` (`#nextcoursebtn`) beside `Retry`, `Watch replay` and `Courses`.
- **Career 2.19 overhaul.** `src/55d-career.js` replaces all 9 Safety contracts with Crash and Chain Reaction contracts on `splash`, `superstore`, `royal`, `wedding`, `cruise`, `lodge`, `scrapyard`, `museum` and `site`, preserving all 30 contract IDs and chapters for `ff-career-v1` saves. Copy now says `Shop credits`.
- **Unified skillful controls.** Removes the `Simple` vs `Advanced` split (`chargeRate` unified at `1.0`). Tapping `Space` on orange (+ optional arrow) triggers directional bails directly without a pre-bail `Shift` Load hold; mid-air arrows steer, `Space` + arrow flips/rolls, and optional `Shift` poses; tapping `Space` on impact (+ optional arrow) triggers a merged `0.65 s` Impact Bounce with bank-shot/follow-up tracking. The tutorial is now 4 pure Crash Arcade steps (existing `'safety'` progress resolves as `'done'`).

## Regression checks

Follow the [standard checks](HANDOFF.md). Key checks for 2.20.0:

- `node --test tools/tests/*.test.mjs` (including updated `simple-controls.test.mjs`)
- `node tools/tests/refresh-rate.js`
- `node tools/tests/lean-fest.js`
- `node tools/tests/rebound.js`
- `node tools/tests/tuttest.js`
- `node tools/tests/careertest.js`
- `node tools/tests/overdrive.js`
