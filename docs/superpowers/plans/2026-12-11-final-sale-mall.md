# Final Sale Mall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a seventh course, Final Sale Mall, with an escalator in-run, a fountain, a food court and breakable glass, wired into every mode, released as 1.51.0.

**Architecture:** The course follows the car wash pattern: constants, a ground function, a runtime module (`Mall`) and a `build` function in `src/25-mall.js`, registered as `COURSES.mall` with `step/reset/update/onHit` hooks. Breakable glass is a separate module (`Glass`, `src/25a-glass.js`) that any course can use: a pane is a fixed prop with a glass surface, plus pre-built hidden chunk props, so the existing prop list, replay recording and retry reset carry it.

**Tech Stack:** three.js, Rapier (JS), plain concatenated sources built by `tools/build.mjs`, Playwright acceptance tests in `tools/tests/`.

**Spec:** `docs/superpowers/specs/2026-12-11-mall-atrium-design.md`

## Global Constraints

- One offline file plus the web build. No runtime network calls. No paid generation.
- Phone (performance setting, emulated iPhone 13) budget vs Skyline Parkade: draw calls +10%, triangles +20%, frame time +5%.
- Glass adds at most 25 physics bodies in any run. At most 3 panes per run get physics chunks; later panes break with the spray only.
- Glass breaks only from the cart or rider bodies, at closing speed ≥ 4 m/s (tunable), never from debris.
- The 1280×720 title column must not scroll (menus.js title fit check).
- Nothing existing looks worse or runs slower. Tests are never weakened or skipped.
- Version 1.51.0 in `src/00-head.html`, `package.json`, `package-lock.json`; `HANDOFF-1.51.md`; README section and link.

## Review Focus

1. Every ride on the escalator: the belt must not fling the light wheelchair or wagon off the side or stall the heavy gurney. → mall.js `rides` check (Task 1).
2. Retry right after a smash, and course change away and back: every pane whole, chunks hidden and collision-free, spray cleared. → mall.js `glass` check (Task 2).
3. Replay of a run with a smash shows the same broken panes, chunks and spray. → mall.js `glass` check (Task 2).
4. Safety Trials on the mall: glass still breaks and hurts, but no SMASH points (Safety has no score). → mall.js `content` check (Task 3).
5. A Daily Shift on the mall with its set piece, and a mall ghost. → mall.js `content` check (Task 3).

---

### Task 1: The course

**Files:**
- Create: `src/25-mall.js`
- Modify: `src/00-head.html` (course button and `#i-course-mall` icon; desktop `#course-picker` six columns), `src/11-lighting.js` (AUTO `mall: 'golden'`), `src/19-backdrop.js` (mall backdrop: urban palette, city beyond), `src/59j-ambient.js` (KIND `mall: 'mote'`), `tools/tests/menus.js`, `tools/tests/look.js`, `tools/tests/regress.js` (course lists)
- Test: `tools/tests/mall.js` (sections: `course`, `rides`)

**Interfaces:**
- Produces: `COURSES.mall` (`id 'mall'`, name `'Final Sale Mall'`), constants `MALL_TOP = 6.5`, `MALL_LIP = 0`, `MALL_LIP_Y = 2.2`, `MALL_FOUNTAIN = { x: 0, z: 12, r: 3.5, top: 0.45 }`, `MALL_FOOD = { z0: 17, z1: 28 }`, `MALL_WINDOW_Z = 31`, `mallGroundAt(x, z)`, `MALL_SURF` (names `'Escalator'`, `'Mall tile'`, `'Fountain'`, `'Fountain rim'`, `'Food court table'`, `'Food court chair'`, `'Pretzel kiosk'`, `'Mannequin'`, `'Shopfront'`, `'Planter'`), and `Mall` with `step(h)`, `reset()`, `update(dt)`, `hit(surf, speed, point)`, `belt` (boolean, test hook, default true).
- `FF.Mall` and `FF.MALL` (the constants) exported for tests.

- [ ] **Step 1: Write the failing test** `tools/tests/mall.js` section `course`:
  - the course picker has a visible `[data-course="mall"]` button; choosing it sets `FF.course.id === 'mall'` and `FF.course.name === 'Final Sale Mall'`;
  - the cart starts at `y ≈ MALL_TOP` (±0.2) and `groundAt(start)` is `MALL_TOP`;
  - a no-bail run at charge 0.7: the cart reaches the lip faster with `FF.Mall.belt = true` than with `false` (lip speed at least 1 m/s higher), and the rider comes to rest (`FF.G.state` reaches `report`);
  - a run that lands in the fountain records surface `'Fountain'` and throws a splash (`FF.Mall.splashes > 0`);
  - no page errors.
- [ ] **Step 2: Run it.** `node tools/tests/mall.js course`. Expected: FAIL (no mall button).
- [ ] **Step 3: Build the course** in `src/25-mall.js` per the spec's layout: upper floor and start, down-escalator (sampled `parkSurface` slope with animated tread strips; up-escalator alongside as scenery), mezzanine lip at `MALL_LIP_Y`, sunken lower court, fountain (soft surface like the foam pit, rim, centre jet, coins), food court (light dynamic tables and chairs, pretzel kiosk), far shopfront with mannequins, balconies on both sides, skylight roof, shop signs with lit windows. `Mall.step` pushes bodies on the belt toward 3.5 m/s along the slope (car wash `convey` pattern, never braking a faster body). Register `COURSES.mall` with `rideRamps: true`, `build`, `groundAt`, `step`, `reset`, `update`, `onHit`, a preview camera and a `camera` override if the balconies hide the rider. Add the course button ("Escalator · Glass · Fountain") and icon; desktop picker to six columns.
- [ ] **Step 4: Run** `node tools/tests/mall.js course` → PASS; `node tools/tests/menus.js title` → PASS (column still fits); course lists in look.js/regress.js/menus.js include `mall`.
- [ ] **Step 5: Write `rides`:** for each of cart, wheelchair, wagon, chair and gurney, a no-bail run leaves the lip within `|x| < 2.5` and every ride's lip speed is between 4 and 14 m/s. Run → fix → PASS.
- [ ] **Step 6: Commit** `src/25-mall.js src/00-head.html src/11-lighting.js src/19-backdrop.js src/59j-ambient.js tools/tests/*.js`.

### Task 2: Breakable glass

**Files:**
- Create: `src/25a-glass.js`
- Modify: `src/25-mall.js` (place panes), `src/40-physics.js` (only if a pane body needs enabling or disabling), `src/57-replay.js` (spray replay), `src/50b-sfx.js` or `AU` calls (shatter sound)
- Test: `tools/tests/mall.js` section `glass`

**Interfaces:**
- Consumes: `addProp`, `PROPS`, `propBodies`, `Replay.active`, `G.simT`, `RUN`, `AU`.
- Produces: `Glass.pane({ key: string, x, y, z, w, h, ry = 0, thick = 0.03, pts = 600 })` (call during a course build), `Glass.hit(surf, speed, point)` (from the course's `onHit`), `Glass.break(key, point?, vel?)` (test hook and internal), `Glass.reset()`, `Glass.update(dt)`, getters `broken` (keys broken this run, in order), `chunked` (count with chunks this run), `panes` (all keys on the current course). Surface `GLASS_SURF = { name: 'Glass', hard: 1.1, glass: true }` with `pane` key on a per-pane copy. Constants `GLASS_SPEED = 4`, `GLASS_CHUNKED_MAX = 3`, `GLASS_SPRAY = 30`.
- `FF.Glass` exported.

- [ ] **Step 1: Write the failing test** section `glass`:
  - the mall has 10–14 panes;
  - driving the cart sideways into an escalator balustrade at ≥ 5 m/s breaks that pane: `broken` has its key, its mesh is hidden, its collider no longer collides (a probe body passes through), 4–6 chunk meshes are visible and their bodies are dynamic and moving;
  - a contact at 2 m/s does not break it;
  - `Glass.break` on five panes in one run: `broken.length === 5`, `chunked === 3`;
  - extra physics bodies after five breaks are at most 25 more than before any break;
  - `KeyR` restores every pane (meshes visible, colliders solid, chunks hidden and not colliding, `broken` empty), and so does choosing another course and coming back;
  - a replay of a run with a smash: at the replay's end the same panes are hidden and chunk meshes are visible, and the spray instance count is above 0;
  - no page errors.
- [ ] **Step 2: Run** → FAIL (`FF.Glass` undefined).
- [ ] **Step 3: Implement `Glass`.** A pane is a fixed prop with a thin cuboid collider and a transparent glass mesh (`depthWrite: false`, no transmission, shared material). For each pane, build its chunks once: 4–6 jagged prisms cut from the pane rectangle (random seeded fan around an off-centre point), each a dynamic prop that starts disabled (hidden mesh, body disabled or parked far below with collisions off). `break`: disable the pane collider and hide its mesh; if `chunked < GLASS_CHUNKED_MAX`, enable its chunks at the pane's place with some of the hitter's velocity; always spawn the spray (one instanced mesh, 30 shards, simple gravity and one floor bounce from `groundAt`, then resting glints); play the shatter (noise burst + high detuned tones, volume by speed); record `{ key, t: G.simT, point }` on `RUN.glass`. `reset` restores everything. In replay, re-run recorded sprays at their times with the same seed.
- [ ] **Step 4: Place panes** in `src/25-mall.js`: both balustrades of the down-escalator (3 panes a side), the pretzel kiosk's sneeze guard (1–2), the shop window (3). Course `onHit` calls `Glass.hit` first.
- [ ] **Step 5: Run** `node tools/tests/mall.js glass` → PASS. Also `node tools/tests/mall.js course rides` still PASS.
- [ ] **Step 6: Commit.**

### Task 3: Scoring and every mode

**Files:**
- Modify: `src/25a-glass.js` (SMASH card), `src/55-missions.js`, `src/55a-contracts.js`, `src/55b-daily.js`, `src/59g-dressing.js`, `src/56-safety.js`, `src/56d-safety-mat.js`, `src/55d-career.js`, `src/59f-called.js`, `README.md` (mall in the course list, glass)
- Test: `tools/tests/mall.js` section `content`; existing tests that list stages or contracts (update expected counts only where the new content is the reason)

**Interfaces:**
- Consumes: `Glass.broken`, `RUN.glass`, `run.surfaces`, `run.hits`.
- Produces: run record field `glass` (number of panes broken), `windowSmashed` (boolean), Safety stage `mall` (number 6, `previous: 'carwash'`, carwash `next: 'mall'`).

- [ ] **Step 1: Write the failing test** section `content`:
  - Arcade: a smash shows a `SMASH` card and adds points (score after > before), more for the shop window than a balustrade;
  - Safety on the mall: a smash adds no points, glass still counts as a hit surface;
  - challenges: `Make a Wish` (fountain), `Window Shopping` (shop window), `Clean-up on Aisle 5` (3 panes) exist for `mall`, and each passes on a run record built to meet it and fails on one that does not;
  - three mall stunt contracts exist and resolve the same way;
  - Daily: `plan()` for some date picks `mall` with a base target, and its set piece shows on the Daily row; the three mall Set Dressing slots exist;
  - Safety: stage `mall` is number 6, locked until a Car Wash medal, unlocked after; its target is the fountain and the crash mat fits inside the fountain;
  - Career: chapter 4 has three mall contracts;
  - a mall run saves a ghost that loads on the next attempt;
  - Called Shot has a `mall` odds entry.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** each piece in the existing style of its file. Probe the Daily base target and Called Shot odds with the existing probe method (record the numbers in the handoff). Set Dressing slots go where riders land (probe pelvis first-touchdown z over ~20 launches).
- [ ] **Step 4: Run** `node tools/tests/mall.js content` → PASS; then `set-dressing.js`, `safety-targets.js`, `called-shot.js`, `menus.js`, `regress.js` → PASS.
- [ ] **Step 5: Commit.**

### Task 4: Crowd, look and speed

**Files:**
- Modify: `src/25-mall.js`, `src/59d-crowd.js` / `src/59d2-fans.js` (only if balconies need a placement hint), `tools/tests/look.js` (mall in shading/contact/bevels; record its own bevel baseline as built, since it never had a pre-bevel version)
- Test: `tools/tests/mall.js` section `look`; perf probe `scratchpad/perf149.js` adapted to take a course id

- [ ] **Step 1: Write the failing test** section `look`: spectators placed on the mall stand on balcony or floor height (never mid-air, never in the play lane), at least 12 of them; front-row fans load; the shopfront lit-window material follows the clock (midday < dusk); contact shadows exist for the cart on the mall.
- [ ] **Step 2: Run** → FAIL where placement or lighting is missing; fix; PASS.
- [ ] **Step 3: Perf.** Probe Parkade (1.50 build) and the mall (new build) on emulated iPhone 13, performance setting: draw calls, triangles, frame ms, two rounds. Must sit within the Global Constraints budget; trim the mall's geometry until it does. Also confirm the other six courses did not change (same probe on plaza, 1.50 vs new).
- [ ] **Step 4: Screens.** Screenshots at 1280×720 and iPhone 13: title, mall preview, the escalator descent, a fountain landing, a smash, the food court settle, a dusk run. Look at each; fix anything that looks worse than the other courses.
- [ ] **Step 5: Commit.**

### Task 5: Release 1.51.0

- [ ] Version 1.51.0 in the three places; README link to `HANDOFF-1.51.md`, `HANDOFF-REVIEW.md` pointer.
- [ ] `HANDOFF-1.51.md`: what the player gets, how it is built, tuned values with their probes, checks (RED→GREEN per check, suite, perf table, screens), published version.
- [ ] Full suite `FF_TEST_OUT=<dir> FF_TEST_JOBS=3 bash tools/run-tests.sh` → 50 tests, 0 failed.
- [ ] Build, commit, push; publish `dist/game.js` and `dist/index.html` to artifact `cb476219-c51a-4213-866a-bbe0f991be28` (list_files first, patch mode, `shared_live: "public"`, `artifact_title: "Fracture Fest"`); verify sha256s; record the version; commit and push.
