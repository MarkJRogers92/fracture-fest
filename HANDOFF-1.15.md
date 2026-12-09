# Fracture Fest 1.15 — handoff

This builds on 1.14 (see `HANDOFF-1.14.md`). Build with `npm ci` and `npm run build` as before. This release adds **Called Shot**, makes the X-ray close-up readable, puts doubles in reach with **Bullet Time**, and polishes the report and splash. These were the items still open from the 1.12.1 review.

## 1. Called Shot (`src/59f-called.js`, new)

Each Crash Arcade run, the ER asks for one body part to land on first.

- **Requests:** feet, hands, tailbone or knees.
  - Head and back were left out. From a seated launch they almost never land first: 1 in 60 attempts, across ten air strategies on three courses.
  - With the "release when the card shows ✓" strategy, every remaining part can be called on every course. Out of 10 attempts each:

    | Course | Feet | Hands | Tailbone | Knees |
    |---|---|---|---|---|
    | Civic Center Steps | 4 | 4 | 4 | 1 |
    | Freight Yard | 3 | 4 | 2 | 2 |
    | Drainpipe Skatepark | 6 | 4 | 1 | 5 |

- **When it runs:** `startRun` calls `CalledShot.start()`. This covers Career and Daily Shift Arcade runs too. Safety and tutorial runs get no request.
  - With `?balanceSeed=x`, the request comes from `seededRandom(seed + ':called')`, so seeded runs are repeatable.
- **The chip:** `#called-chip`, under the score in `#scorebox`. It shows the request (*ER requests · HANDS first · ×1.5*), then *Called it ✓*, or *ER asked for knees · landed tailbone*.
- **In the air:** the Arcade trick card's `#air-call` line uses the Safety landing forecast. `SafetyAir.classify` is now exported for this.
  - It reads *Landing: hands ✓* in green when the part heading for the ground is the one asked for.
  - Otherwise it reads *Landing: feet · want hands*.
- **The shot:** the first touchdown after at least 0.35 s of air, as decided by `Tricks.touchdown()`.
  - **A hit:** a flat 1,500 points times the crowd's hype multiplier. For the next 0.8 s of sim time, every trick and injury award is multiplied by 1.5 (`CalledShot.mult()` in `award()` and in the trick scoring). The extra is tallied in `RUN.called.bonus`.
  - There is a *CALLED IT!* comic word, a HUD pop, a two-note chime and a crowd hype bump.
  - **A miss:** nothing is paid, and the chip says what landed.
- **Report:** a *Called Shot* section with one row.
  - A hit shows the total bonus.
  - A miss shows what was asked, what landed, and a hint ("steer or turn to bring the knees under you").
- **Score scale:** a hit adds roughly 1,600–8,500 points. The top end is a hit that also lands a trick and a big break inside the window. Expect Arcade scores, and seeded expectations, to rise accordingly.

## 2. Readable X-ray (`src/10-core.js`, `src/50-injury.js`, `src/58c-scars.js` new, `src/60-game.js`)

- **Navy film.** The grade's X-ray ramp now drops the lit scene to a dim navy, `pow(lum, 2.4) × 0.3` tinted blue, mixed at 96%. Previously it washed everything pale.
- **Keeping broken bones red.** The old rule kept any pixel where red led green, which kept brick, cones and red shirts in full colour.
  - Broken bones of tier 4 and 5 now glow pure `#ff0000`, with no green or blue in either the emissive or the base colour.
  - The grade keeps a pixel red only if red is bright (above 0.8) and green and blue are under about 5% of it.
  - Kept pixels are painted a fixed, pulsing `vec3(0.7, 0, 0)`. A brighter red is bleached to cream or orange by ACES tone mapping, and the sRGB curve lifts any green.
  - The replay uses the same colours.
- **Label on the bone.** `spawnText(…, follow)` takes a body part.
  - The X-ray break's *CRACK!* label is drawn every frame at that part, 0.24 m above it plus a slow rise, instead of drifting up from the contact point.
  - It is forced past the 0.3 s text throttle, which in a fast harness sometimes let an *OOF!* from the same frame win.
- **On the hit frame** (X-ray breaks only):
  - an additive flash sprite at the contact, about 0.07 s long;
  - a dust puff off the surface, grey-brown on grass, skipped with Reduce motion;
  - a 0.2 s camera jolt along the hit direction (`G.kickT`, `G.kickDir`), skipped with Reduce motion.
- **Scars** (`Scars` module):
  - A Rapier ray along the hit direction finds the surface. Only colliders on fixed bodies count, so no mark lands on the cart, a prop or the rider.
  - A decal is placed on that surface, aligned to its normal: a starred crack with chipped highlights on hard ground and walls, a torn divot on grass.
  - At most 8 per run, drawn in a pool. They fade in, stay for the run, and are cleared by `startRun`.
  - They are hidden during replays, along with the flash.

## 3. Bullet Time doubles (`src/59-aerial.js`, `src/55d-career.js`, `src/37-mutators.js`)

- Before this release, Bullet Time only slowed the clock. Rotation per sim-second was the same, so a held flip still peaked at 1.0–1.3 turns, and a double was never possible on purpose.
- With the Bullet Time mutator on (Arcade only), a held trick spins ×1.8 (`BULLET_SPIN`) and draws the air reserve at 0.7× (`BULLET_COST`).
  - A flip held through the flight now peaks at 2.1–2.6 turns, which is a double but never a triple.
- Normal runs are unchanged.
- The *Trick Ticket* contract now runs with Bullet Time, and its brief says to hold the flip right through the slow motion. Its two-turn goals were unreachable before.
- The mutator detail and two new loading tips (Called Shot and Bullet Time doubles) explain it.

## 4. Report and splash polish (`src/00-head.html`, `src/60-game.js`, `src/55-missions.js`)

- **Condition stamp on phones** (max-width 620 px): it goes into the totals block after the bill, before the buttons, at a smaller size. It no longer covers the *Emergency Dept. Intake* title.
- **Missed challenges show amounts:** a challenge that counts something has a `progress(run, total)` function. A miss shows it in red under the detail.
  - *12,340 of 20,000*, *best 0.6 s of 1.0 s*, *2 of 3* pillars, *1 of 2* alarms, *3 of 4* brushes.
  - Yes/no challenges stay as they were.
- **Splash Start button:**
  - It used yellow text on the red button, pulsing its opacity down to 45%, which read as olive on red.
  - It now has white text like every other primary button and stays fully opaque. A solid yellow ring and a glow swell instead.
  - The cyan focus outline is dropped on this one button: it is the splash's only control, and the outline's 3 px gap framed the glow as an olive band.

## 5. Tests

| Test | What it checks | Result on this build |
|---|---|---|
| `called-shot.js` (new) | Four known hits, one per target, across three courses. Each must pay ≥ 1,500 and show the chip, the ✓ air card and the report row. A run that ignores the request must miss, say what landed, and pay 0. Safety shows no request. | pass: 4 of 4 hits (bonus 1,638–8,475), the miss pays 0 |
| `xray-readable.js` (new) | First X-ray break on three courses. The frame must be mostly navy, with red bone pixels and a white skeleton. The label must stay within 0.6 m of the bone. A crack mark must exist and persist, and retry must clear it. | pass: 93–94% navy, 27–50 red px, label within 0.25 m, 1 crack mark per course |
| `bullet-doubles.js` (new) | Skatepark, ↑ ↓ ← × three charges. Bullet Time must land a double in ≥ 8 of 9 runs; without it, 0 of 9 may reach two turns in the first flight. Trick Ticket must carry Bullet Time. | pass: 9 of 9 doubles with it, 0 of 9 without |
| `career-progress.test.mjs` | Career saves and rewards | 8 of 8 pass |

`regress.js` (22 base runs and Daily), `seedtest.js`, `settle-report.js`, `settle-view.js` (97.4%), `input-transitions.js`, `cliptest.js`, `careertest.js`, `bail-window.js`, `trick-finish.js` (9 of 9 on each axis) and `landing-guide.js` (96.8%) all pass.

## 6. Not done

- Called Shot pays the same for every target, though knees and tailbone are harder on some courses (1–2 in 10 with the simple strategy). A per-course weight, or a bigger multiplier for the rare ones, may feel fairer after real play.
- The X-ray's pale impact ring (`spawnRing`, unchanged) is large in the close-up and softens the navy film for its first frames.
- Scars can land on the top of a stair edge or a rail. Placement is right, but a decal on a thin rail is mostly hidden.
- Still open from the review: checking whether steering into the crowd dominates scoring, which needs real play.
