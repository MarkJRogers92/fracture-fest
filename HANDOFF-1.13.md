# Fracture Fest 1.13 — handoff

This builds on 1.12 (see `HANDOFF-1.12.md`). Build with `npm ci` and `npm run build` as before. This release makes the three top changes from the 1.12.1 review: a bail warning you can react to, held flips that finish, and a landing you can see in flight.

## 1. Bail warning and timing (`src/60-game.js`, `src/00-head.html`)

- **Ready phase.** For `HUCK_READY_S = 0.45` s before the window opens:
  - `#huckCue` gets the class `bail-soon` (white, "GET READY · BAIL ON ORANGE", prompt "WAIT FOR IT");
  - three rising square-wave ticks play;
  - the lip strip (`HUCK_SOON_COLOR`) sweeps white; it holds steady with Reduce motion.
  - When the window opens, `bail-soon` is removed, a blip plays, and the strip turns orange (`HUCK_OPEN_COLOR`).
- **Window sized by time.** `huckSpan()` latches `G.huckFrom` when the ready phase starts.
  - The length is `HUCK_WINDOW_S = 0.38` s at the measured approach speed plus the damped acceleration `G.approachAccel`.
  - The window never starts before the course's old `huckBack` start.
  - `canHuck()` uses the span. `bailTiming(p, v)` returns approach/lead, open or past/lag in seconds.
- **Bigger meter.** `#bail-meter` is 12 px tall and up to 280 px wide. The `.soon` state is white and `.ready` is orange with a glow.
- **Early/late feedback.** A bail outside the window (not in Safety) stores `RUN.bailTiming = {early, s}`:
  - within 0.6 s, it pops **TOO EARLY** or **TOO LATE**;
  - the report tip reads "Early by 0.20 s · wait until the {lip} strip turns orange…" or "Late by 0.12 s · bail as soon as…".
- **Tests and harnesses.** Anything that bails "when the cue shows" must also check `!cue.classList.contains('bail-soon')`. `tools/balance-harness.js` and the older test scripts have been updated.

## 2. Held flips finish (`src/59-aerial.js`, `src/59b-tricks.js`, `src/55d-career.js`)

- **Finishing assist.** With a trick arrow held in the turn's direction, past 50% of a turn, the flail rate ramps up to ×2.2 over the next 15% (`FINISH_FROM`, `FINISH_GAIN`, `finishBoost()`).
  - It reads `Tricks.progress()`, which returns `{pitch, roll}` in turns.
  - Credit still needs 91.25% of a turn (`SLACK` is unchanged).
- **Near miss.** If nothing is credited, the rider held a trick (`acc.held`), and the best pitch or roll axis reached 75% or more:
  - `RUN.nearMiss = {kind, pct, label}` is stored;
  - **SO CLOSE · FLIP 89%** pops;
  - the report gets a `.row.near-miss` line ("a full turn needs about 92%").
- **Career progress.** Every goal has an optional `progress(ctx)` string, shown in a `<small>` under each missed goal: "4,200 of 5,000", "best 1.8 s", "1 of 2 · best flip 89%", "late by 0.12 s".
  - The report header is now "This run: x/3 · Best: y/3". This also removes the old "1 full turns" plural bug.

## 3. Landing visible in flight (`src/59-aerial.js`, `src/59c-trails.js`, `src/60-game.js`)

- **Prediction.** `predict()` includes the held steering acceleration (`steerAx`, `steerAz`) for as long as the air-control reserve lasts (`steerFor`).
- **Marker.**
  - The Arcade ring is white (`ARCADE_GUIDE`) with a dark halo, so it reads on every course.
  - Safety keeps its mint and red colours.
  - A dotted arc of 14 instanced spheres follows the predicted path to the ring (Arcade only).
- **Camera.** In flight, `updateCamera` aims halfway to the landing, pulls back far enough to fit it, and swings to the side of the flight path nearest the current yaw.
  - In portrait (aspect < 0.85), the camera sits directly behind the rider instead.
  - Reduce motion only pulls back a little.
- **Trails.** They are shorter (0.25 s of game time), thinner (0.034), and off on the Performance setting.
- **Air card.** The trick arrows (up, down, side) light only while Space is held in Arcade.

## 4. New acceptance tests (`tools/tests/`)

| Test | What it checks | Result on this build |
|---|---|---|
| `bail-window.js` | Every course at charges 0.4/0.7/1: ready phase ≥ 0.40 s and window ≥ 0.33 s; a late bail gives "Late by 0.xx s" | ready 0.43–0.47 s, window 0.33–0.50 s |
| `trick-finish.js` | Skatepark, front/back/roll, 3 charges × 3 seeds × 3 bail timings: at least 8 of 9 land a turn per axis | 9 of 9 on every axis |
| `landing-guide.js` | Plaza and loading dock, four inputs, desktop and phone: ring on screen and clear of the HUD on ≥ 90% of airborne frames; lateral error at 0.3 s ≤ 1.5 m | 96.8%; error ≤ 0.09 m |
| `career-progress.test.mjs` | New case: missed goals show progress | 8 of 8 pass |

`regress.js`, `seedtest.js`, `settle-report.js`, `input-transitions.js`, `cliptest.js` and `careertest.js` (needs a server on port 8038) all pass.

## 5. Not done

- The review's optional idea to let Bullet Time make doubles reachable. Doubles still happen only through bounces.
- None of this has been played by a person yet. The timing constants are set by the tests, not by feel.
