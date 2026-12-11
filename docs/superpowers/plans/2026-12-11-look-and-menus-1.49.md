# 1.49 Look and Menus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every course, ride and character look richer at every quality setting, phones included, and make the title screen, Gear Shop and report screen lighter, without costing frame time.

**Architecture:**
- A new module, `src/12-look.js`, owns the shared visual helpers: baked shading, shaded material copies, rim light, outline, contact shadows and the debug read-out. Course and character code calls into it.
- A new module, `src/59j-ambient.js`, owns foliage sway and drifting particles.
- The menus gain one inline SVG icon sprite in `src/00-head.html`, plus an `icon()` helper in `src/58b-ui.js`. The title, Gear Shop and report renderers use them.

**Tech Stack:** three.js (`onBeforeCompile` patches, `InstancedMesh`, `RoundedBoxGeometry`), HTML/CSS, Playwright acceptance tests in `tools/tests/`.

**Spec:** `docs/superpowers/specs/2026-12-11-look-and-menus-1.49-design.md`

## Global Constraints

- One offline file plus the existing web build. No runtime network calls; icons and textures are drawn in code.
- Tests are never weakened or skipped. Existing selectors that tests use (`.course`, `data-course`, `data-ride`, `data-mode`, `#gearbtn`, `#statsbtn`, `#startbtn`, `.gear-shop`, report ids) keep working.
- Keyboard and controller navigation and screen-reader names keep working. Where visible text shrinks, the accessible name keeps the full text.
- Performance budget (iPhone 13, during a crash, two rounds, four outfits, the 1.47/1.48 method): frame time within +5% of 1.48, draw calls no more than +10%, triangles no more than +20%.
- Physics, colliders and scoring are unchanged.
- Nothing may look worse: each visual task ends with a before/after screenshot check.
- Release: version 1.49.0 in `src/00-head.html`, `package.json` and `package-lock.json` (2 lines); README link line; HANDOFF-REVIEW; `HANDOFF-1.49.md`; desktop 1280×720 and iPhone 13 checks; publish.
- Commit messages end with the session's two attribution lines.

## Review Focus

1. **Switching courses many times.** Contact patches, particles and shaded material copies must not pile up or leak. Their counts stay stable after visiting every course twice. (Test in T3 and T5.)
2. **Changing the quality setting while playing.** Contact-patch strength and FXAA follow the new setting without a reload. (Test in T6.)
3. **Reduced motion on.** Sway and particles stop. (Test in T5.)
4. **Skinned Meshy riders.** The outline follows the animated pose, not a frozen T-pose shell. (Test in T4.)
5. **Keyboard and controller on the new title layout.** The Challenges chip and the Daily Shift row open and close from the keyboard, and focus returns. (Test in T7.)

---

### Task 1: Baked shading on static geometry, rides, rider and crowd

**Files:**
- Create: `src/12-look.js`
- Modify: `src/20-level.js` (`addStatic`, `flushStatic`)
- Modify: `src/30-rider.js`, `src/36-vehicles.js`, `src/59d-crowd.js` (shade their merged geometry)
- Test: `tools/tests/look.js` (new), section `shading`

**Interfaces:**
- Produces:
  - `Look.bake(geometry, { base = 0.32, reach = 0.5, under = 0.3, grad = 0.1 } = {}) → geometry`. Adds a `color` attribute, or multiplies an existing one, from each vertex's height above the geometry's own bounding-box minimum (darkened by `base` at the bottom, fading over `reach` metres), from downward-facing normals (`under`), and from a gradient over the piece's height (`grad`, only for pieces taller than 1.5 m).
  - `Look.shaded(material) → material`. A cached clone with `vertexColors: true`; the original is untouched.
  - `Look.debug() → { shaded: number, ... }`. Later tasks add fields.

- [ ] **Step 1: Write the failing test.** `look.js shading`. Open each course (plaza, loading-dock, skatepark, garage, carwash, ramp). On every course:
  - At least 90% of `courseGroup` static meshes have a `color` attribute.
  - Their minimum colour is below 0.85 (some shading is present); their mean colour is above 0.75 (not muddy).
  - A material used both inside and outside the batch keeps `vertexColors === false` on the outside mesh.
  - The cart frame, the classic rider's torso and the crowd's torso geometry have shading below 0.85 at their base.
- [ ] **Step 2: Run it.** `node tools/tests/look.js shading`. Expected: FAIL, `Look is not defined` or "no color attribute".
- [ ] **Step 3: Implement.**
  - `addStatic` calls `Look.bake` on each geometry and buckets it under `Look.shaded(mat)`.
  - The rider, rides and crowd call `Look.bake` on their merged geometry and use `Look.shaded` materials.
  - Expose `FF.Look`.
- [ ] **Step 4: Run it.** `node tools/tests/look.js shading`. Expected: PASS.
- [ ] **Step 5: Look.** Take screenshots of every course from the aim camera, desktop and iPhone 13, before (`git stash`) and after. Tune the strengths until nothing looks muddy. Run `node tools/tests/rides.js && node tools/tests/wardrobe.js`. Expected: PASS.
- [ ] **Step 6: Commit** as "Look: baked shading on the courses, rides, rider and crowd".

### Task 2: Rounded edges

**Files:**
- Modify: `src/20-level.js`, `src/21-skatepark.js`, `src/22-garage.js`, `src/23-carwash.js`, `src/24-ramp.js`, `src/59g-dressing.js` (visible box props)
- Modify: `src/12-look.js` (`Look.box`)
- Test: `tools/tests/look.js` section `bevels`

**Interfaces:**
- Produces: `Look.box(w, h, d, { r } = {}) → BufferGeometry`. A `RoundedBoxGeometry` with 2 segments and radius `r ?? min(w, h, d) * 0.06`, capped at 0.05 m. Boxes thinner than 2 cm fall back to `BoxGeometry`. A counter feeds `Look.debug().bevelled`.

- [ ] **Step 1: Write the failing test.** `look.js bevels`. On each course:
  - `Look.debug().bevelled >= 8`.
  - The course's triangle count (`renderer.info` after one render from the aim camera) is at most 1.2× the count recorded from 1.48. The test holds the 1.48 numbers, measured once in Step 2.
  - The physics collider count and sizes (`FF.STATIC` list) equal the 1.48 values.
- [ ] **Step 2: Run it.** Record the 1.48 numbers into the test with `git stash`, then run on the change. Expected: FAIL, `bevelled` is 0.
- [ ] **Step 3: Implement.** Swap visible `BoxGeometry` props (planters, kerbs, step nosings, crates, boxes, ramps, pillars, benches, the car-wash frame, barriers) for `Look.box`.
- [ ] **Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots, run `node tools/tests/rides.js`, then commit as "Look: rounded edges on the props".

### Task 3: Contact shadows

**Files:**
- Modify: `src/12-look.js` (contact patches)
- Modify: `src/60-game.js` (call `Look.update(dt)` each frame; register the rider and ride); `src/56e-medic.js`, `src/56h-guard.js`, `src/56i-attendant.js`, `src/59d2-fans.js`, `src/20-level.js` (dynamic props)
- Test: `tools/tests/look.js` section `contact`

**Interfaces:**
- Produces:
  - `Look.contact.add(object3D, radius) → id`.
  - `Look.contact.clear()`, called on course build.
  - `Look.update(dt)`.
  - `Look.debug().contacts = { count, shown, opacity }`.
  - One `InstancedMesh` with a radial canvas texture, `depthWrite: false`, lying on `course.groundAt`. Opacity is 0.55 on performance and 0.3 on balanced and high. It shrinks and fades to 0 at 2.5 m above the ground.

- [ ] **Step 1: Write the failing test.** `look.js contact`:
  - On the plaza at aim, `contacts.count >= 6` and the rider's patch sits within 0.05 m of the ground under the cart.
  - During a run, the rider's patch follows the cart's x/z within 0.1 m.
  - Mid-air above 2.5 m, the rider's patch opacity is 0.
  - After visiting all six courses twice, `contacts.count` on the plaza equals its first value (Review Focus 1).
  - Contacts add exactly 1 draw call.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** as in the Interfaces block.
- [ ] **Step 4: Run it.** Expected: PASS. Then run `node tools/tests/medic-gurney.js && node tools/tests/security-guard.js && node tools/tests/carwash-attendant.js`. Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots at performance and balanced, then commit as "Look: soft contact shadows".

### Task 4: Rim light and outlines

**Files:**
- Modify: `src/12-look.js` (`Look.rim`, `Look.outline`)
- Modify: `src/30-rider.js`, `src/35-meshy-rider.js`, `src/36-vehicles.js`, `src/56e-medic.js`, `src/56h-guard.js`, `src/56i-attendant.js`, `src/59i-outfits.js`
- Test: `tools/tests/look.js` section `rim`

**Interfaces:**
- Produces:
  - `Look.rim(material, { strength = 0.35 } = {}) → material`. Chains any existing `onBeforeCompile`. Adds a fresnel edge term in the colour of the current sun, read from a shared uniform updated by `11-lighting.js`. Sets a `customProgramCacheKey` suffix.
  - `Look.outline(mesh, { width = 0.012 } = {}) → Mesh`. A child copy with a `BackSide` black material, pushed out along normals in the vertex shader; it works with skinning.
  - `Look.setOutlines(on)`, toggled by x-ray.
  - `Look.debug()` adds `rimmed` and `outlines`.

- [ ] **Step 1: Write the failing test.** `look.js rim`:
  - The rider, the current ride and the medic have rim-patched materials (`rimmed >= 3`).
  - The rider and ride have outlines (`outlines >= 2`), visible at aim.
  - With x-ray held (`G.xrayT = 1`), every outline is hidden; it shows again after.
  - On the Meshy rider, the outline mesh is a `SkinnedMesh` bound to the same skeleton (Review Focus 4).
  - The Medical File portrait still returns a picture.
  - Draw calls at aim rise by no more than 10% against 1.48 on the plaza.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** as in the Interfaces block.
- [ ] **Step 4: Run it.** Expected: PASS. Then run `node tools/tests/outfit-look.js && node tools/tests/medical-file.js && node tools/tests/postcard.js`. Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots of every rider on every ride, then commit as "Look: rim light, and outlines on the rider and ride".

### Task 5: Surface detail and ambient motion

**Files:**
- Modify: `src/20-level.js` (`macroVar` on more materials)
- Create: `src/59j-ambient.js`
- Modify: `src/60-game.js` (build on course change, update each frame)
- Test: `tools/tests/look.js` section `ambient`

**Interfaces:**
- Produces:
  - `Ambient.build(courseId)`, `Ambient.update(dt)` and `Ambient.debug() → { sway: number, particles: number, moving: boolean }`.
  - Sway is a vertex patch on `MAT.leaf` and `MAT.hedge` (their shaded copies), using a shared `uTime` and a `uSway` amplitude. `uSway` is 0.04 m, scaled by `1 + |Wind.current()| * 0.15`, and 0 when `settings.motion` is false.
  - Particles: one instanced mesh of 40 leaves or dust motes per course, recycled within 25 m of the camera.

- [ ] **Step 1: Write the failing test.** `look.js ambient`:
  - Plaza: `sway > 0`, `particles === 40`, and particle positions change over 1 s.
  - With reduced motion on (`settings.motion = false` via the Settings toggle), `sway === 0` and particles do not move (Review Focus 3).
  - After visiting every course twice, `particles === 40` (Review Focus 1).
  - `MAT.paint`, wall and plastic materials have the `macroVar` patch (`customProgramCacheKey` or an `onBeforeCompile` marker).
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** as in the Interfaces block.
- [ ] **Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots, then commit as "Look: swaying foliage, drifting leaves, surface detail".

### Task 6: The phone setting and the performance check

**Files:**
- Modify: `src/10-core.js` (`applyGraphicsQuality`)
- Test: `tools/tests/look.js` section `quality`; perf script in the scratchpad (the 1.48 method)

**Interfaces:**
- Consumes: the contacts, sway and rim from T3–T5.
- Produces: `applyGraphicsQuality(q)` also sets the contact opacity. It enables FXAA on performance only if the measured cost is within budget (decided in Step 4).

- [ ] **Step 1: Write the failing test.** `look.js quality`:
  - Switching from performance to high to performance through Settings changes `contacts.opacity` 0.55 → 0.3 → 0.55 without a reload (Review Focus 2).
  - On performance, `contacts.shown > 0` and `rimmed > 0`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Measure.** Run the four-outfit iPhone 13 performance script, two rounds, on 1.48 (`index-148.html`) and on this build. Fail the budget and you tune or cut until it passes. Try FXAA on performance; keep it only if frame time stays within the budget. Ledger the numbers.
- [ ] **Step 5: Run and commit.** Expected: PASS. Commit as "Look: the phone setting gets the new look".

### Task 7: Icon set and title screen

**Files:**
- Modify: `src/00-head.html` (SVG sprite, title CSS, course and ride markup)
- Modify: `src/58b-ui.js` (`icon()`), `src/60-game.js` (ride labels, course detail line, challenges chip), `src/55b-daily.js` (compact row), `src/55a-contracts.js` (preview inside the chip)
- Test: `tools/tests/menus.js` (new), section `title`

**Interfaces:**
- Produces:
  - `icon(name, { label } = {}) → string`. Returns `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`, plus a visually hidden label when given.
  - Names: `coin`, `lock`, `star`, `check`, `cross`, `trophy`, `info`, `calendar`, `flame`, `ride-cart`, `ride-wheelchair`, `ride-wagon`, `ride-chair`, `ride-gurney`, `course-plaza`, `course-loading-dock`, `course-skatepark`, `course-garage`, `course-carwash`, `course-ramp`.
  - `#course-detail`, one line under the course grid.
  - `.chip[data-chip="challenges"]` with `aria-expanded`, opening `#course-goals-list`.
  - The Daily Shift row gets `.daily-row` with a Start button, and `.daily-more` toggled by a button with `aria-expanded`.

- [ ] **Step 1: Write the failing test.** `menus.js title`:
  - Every `#i-*` symbol listed exists and renders with non-zero size.
  - Visible words on `#title` (innerText split on whitespace) are at most 60% of the 1.48 count, which the test holds after measuring it once.
  - Each course button's accessible name still contains its full name. `#course-detail` reads "24 steps · Rails · Planters" for the plaza.
  - A locked ride's accessible name says "unlocks at ★ 4" and shows the lock icon.
  - At 1280×720, `.menu-content` `scrollHeight <= clientHeight`. On an iPhone 13, `#startbtn`'s bottom is within the viewport at scroll 0.
  - The challenges chip opens with Enter and closes with Escape, focus returns to it, and the controller's A button opens it (Review Focus 5).
  - `tools/tests/` tests that read title text still pass.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it.** `node tools/tests/menus.js title`, then the title-touching tests: `node tools/tests/daily.js && node tools/tests/rides.js && node tools/tests/unlocks.js && node tools/tests/contracts.js && node tools/tests/friends.js`, running only those that exist. Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots on desktop and iPhone 13, then commit as "Menus: icon set, and a lighter title screen".

### Task 8: Gear Shop, report screen and shared style

**Files:**
- Modify: `src/54-gear.js` (and the wardrobe panel's renderer), `src/60-game.js` (report: notes, rank card, challenge chips), `src/00-head.html` (shared `.chip` and `.card` CSS)
- Test: `tools/tests/menus.js` sections `shop` and `report`

**Interfaces:**
- Consumes: `icon()` from T7.
- Produces:
  - Gear and Wardrobe rows: the description element gets `.desc` and is shown only on the selected or focused row.
  - Report: `.report-note` (one merged line); the achievement folds into `.rank-card`; challenges go in `.challenge-chips > .chip[data-done]`, with progress text in each.

- [ ] **Step 1: Write the failing test.**
  - `menus.js shop`: at most one `.desc` is visible at a time, and the focused row's `.desc` is visible. Each price shows the coin icon, with the accessible name keeping "60 credits".
  - `menus.js report`: after a seeded plaza run, there is exactly one `.report-note`, three `.challenge-chips .chip` with "4,880 / 20,000"-style progress on Trauma Ward, and no separate achievement line. The report's visible words are at most 75% of 1.48's.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it.** Then run `node tools/tests/wardrobe.js && node tools/tests/gear.js && node tools/tests/settle-report.js && node tools/tests/achievement-toast.js && node tools/tests/medical-file.js`, running only those that exist. Expected: PASS.
- [ ] **Step 5: Look and commit.** Take before/after screenshots, then commit as "Menus: lighter Gear Shop and report screen".

### Task 9: Release 1.49 and publish

**Files:**
- Modify: `src/00-head.html`, `package.json`, `package-lock.json` (1.49.0); `README.md` (link line and feature paragraphs); `HANDOFF-REVIEW.md`
- Create: `HANDOFF-1.49.md`

- [ ] **Step 1: Bump the version and write the docs,** with the performance table from T6.
- [ ] **Step 2: Build.** `npm run build`
- [ ] **Step 3: Run the full suite.** `FF_TEST_OUT=<scratch>/suite149 bash tools/run-tests.sh`. Expected: `DONE: 49 tests, 0 failed` (47 plus `look.js` and `menus.js`).
- [ ] **Step 4: Screenshot review.** Desktop 1280×720 and iPhone 13: every course, the title, Gear Shop, a run, a crash, the report, a replay and the Medical File, compared with 1.48.
- [ ] **Step 5: Commit and push** as "1.49.0: richer code-built look, lighter menus".
- [ ] **Step 6: Publish.**
  - Call `list_files`, then `publish_files` in patch mode with the changed `dist/` files, `shared_live: "public"`, `artifact_title: "Fracture Fest"` and `base_version` = the live version (`1796944319-1775`).
  - Verify each file's sha256.
  - Write the result into `HANDOFF-1.49.md`, then commit and push as "1.49 notes: published".
