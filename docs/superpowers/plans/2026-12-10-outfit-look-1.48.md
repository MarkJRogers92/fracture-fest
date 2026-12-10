# 1.48 Outfit Look, Lighter Load, Moving Outfits — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remodel every code-built Wardrobe item so it looks finished and shows on every ride, load the medic, guard and attendant models only where they appear, and add moving cape and wings, a hat that flies off (in replays too) and a Medical File portrait.

**Architecture:** All outfit work stays in `src/59i-outfits.js`, whose items are groups on the rig (`RV.head.g`, `RV.chest.g`). Each remodelled item merges its parts by material. The flying hat is a separate scene-level object that the replay records like the rig. Character loading moves from boot-time idle callbacks to each module's own `update()`, gated on its visibility rule.

**Tech Stack:** three.js (MeshPhysicalMaterial, BufferGeometryUtils.mergeGeometries, CanvasTexture), Playwright browser tests run by `tools/run-tests.sh`, build `npm run build`.

**Spec:** `docs/superpowers/specs/2026-12-10-outfit-look-1.48-design.md`

## Global Constraints

- **Look:** nothing may look worse than in 1.47 from any view the game shows: title idle rider, chase camera, crash camera, replays, Gear Shop preview, x-ray.
- **Performance budget** (the 1.47 `perf.js` method, iPhone 13, during a crash, with and without a full outfit):
  - frame time within 0.5 ms of 1.47 (7.1–7.8 ms);
  - at most 10 more draw calls than 1.47 (about 261–264);
  - no texture larger than 256 px;
  - canvas textures drawn once.
- **Draw calls per item:** each remodelled item merges its parts by material, at most 4 meshes per item.
- **Offline build:** one offline file, and no network calls at run time other than the web build's own model files.
- **Paid generation:** none (no Meshy, no ElevenLabs).
- **Tests:** never weakened or skipped.
- **Version:** 1.48.0, set in the `src/00-head.html` meta, `package.json`, and `package-lock.json` (2 lines).
- **Release docs:** update the README link line and HANDOFF-REVIEW; write `HANDOFF-1.48.md`; check at desktop 1280×720 and iPhone 13.
- **Commit messages** end with the two lines `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01Vf9mX3uq8hTcjVeRepUpSw`.
- **Git and publishing:** push only to `claude/brave-babbage-ivkq4f`. Publish to artifact `cb476219-c51a-4213-866a-bbe0f991be28` in patch mode, with `shared_live:"public"`, `artifact_title:"Fracture Fest"`, and the live version as `base_version`. Verify sha256 afterwards.

## Review Focus

1. **Trying on a hat in the Gear Shop after the worn hat flew off:** the tried hat shows on the head. Tested in Task 5.
2. **X-ray during or after the hat's flight:** the flying hat is hidden like every outfit item. Tested in Task 5.
3. **Big Head:** the flying hat keeps the head's scale when it leaves. Tested in Task 5.
4. **Closing a replay after watching the hat fly off:** the live state (hat off, at its resting spot) is restored, not the last replay frame. Tested in Task 5.
5. **A character model that finishes loading after launch:** it stays hidden until the next title or aim state. Tested in Task 3.

---

### Task 1: Hats remodelled and fitted

**Files:**
- Modify: `src/59i-outfits.js` (HATS builders, `mat`, canvas textures, `FIT`, `apply()`, `debug()`)
- Create: `tools/tests/outfit-look.js`

**Interfaces:**
- Produces:
  - `Outfits.debug().hat.meshes` (count after merging, ≤ 4);
  - `Outfits.debug().hat.box` = `{ min: [x,y,z], max: [x,y,z] }` in head space;
  - `FIT[rider].brow` (the head-space y of the brow) and `FIT[rider].r` (head radius at the brow), for classic, meshy and patient.
- Helper: `merge(group)` in `59i-outfits.js` replaces a builder's child meshes with one mesh per material (`BufferGeometryUtils.mergeGeometries`, applying each child's matrix first).

- [ ] **Step 1: Write the failing test `hats` in `tools/tests/outfit-look.js`** (the same server and open helpers as `wardrobe.js`).

  For each rider in classic, meshy and patient, and each hat in cap, cone, dome, visor, crown, bandage and halo, try the hat on (`FF.Wardrobe.tryOn`), wait for `FF.Outfits.ready()`, then read `FF.Outfits.debug()`:

  ```js
  assert.equal(d.hat.visible, true);
  assert.ok(d.hat.meshes <= 4, `${rider} ${id}: ${d.hat.meshes} meshes`);
  assert.equal(d.classicCap, rider === 'classic' ? false : d.classicCap, 'any hat hides the backwards cap');
  if (id === 'bandage') assert.ok(d.hat.box.min[1] <= FIT_BROW[rider] + 0.02, 'the bandage reaches the brow');
  if (id === 'halo') assert.ok(Math.abs((d.hat.box.min[1] + d.hat.box.max[1]) / 2 - FIT_BROW[rider]) < 0.05, 'the halo ring sits at brow height');
  ```

  - `FIT_BROW` is read from `FF.Outfits.FIT`.
  - Then try on a back item while the hat is tried on, and assert `classicCap` is still false.
  - With `FF_SHOTS` set, also save `Outfits.closeUp('hat')` for every rider and hat combination.

- [ ] **Step 2: Run it.**
  - Run: `node tools/tests/outfit-look.js`
  - Expected: FAIL. The cap has 8 meshes, and `FIT.classic.brow` is undefined.

- [ ] **Step 3: Implement the remodels.**
  - Look per the spec:
    - **cap:** a crinkled bouffant with a pleated elastic edge, a non-woven speckle texture and sheen;
    - **cone:** a chamfered square base, scuffed plastic and retroreflective bands, wedged at a tilt;
    - **dome:** a clearcoat quartered dome with dummy target marks on both sides, a rim and a chin strap;
    - **visor:** a terry band with a stiff curved mirrored brim;
    - **bandage:** a gauze wrap at the brow plus a crossing pass over the crown, frayed gauze texture, a taped end and a small seep;
    - **halo:** a brushed-steel ring at the brow with four pins at the temples and back.
  - Canvas textures are 256 px or smaller and drawn once.
  - Add `brow` and `r` to `FIT` for each rider, measured the way `headTop` was. The bandage and halo use them instead of fixed radii.
  - Fix the classic cap staying visible when a back item is tried on after a hat.
  - Call `merge()` at the end of each builder.
  - Export `FIT` on the returned object.

- [ ] **Step 4: Run it.**
  - Run: `node tools/tests/outfit-look.js && node tools/tests/wardrobe.js`
  - Expected: both PASS.
  - Then look at the `FF_SHOTS` close-ups of every hat on every rider. Each must look better than the 1.47 sheet (`/tmp/claude-0/s/049570898797/scratchpad/look/sheet-*.png`). Iterate until it does.

- [ ] **Step 5: Commit** `src/59i-outfits.js` and `tools/tests/outfit-look.js`, as "Outfits: remodel and fit every hat".

### Task 2: Back items remodelled and clear of every ride

**Files:**
- Modify: `src/59i-outfits.js` (BACKS builders, the rocket `loadShowpiece` placement, `apply()` back placement per ride, `debug()`)
- Modify: `src/60-game.js` (add `chooseRide` to `window.FF`)
- Modify: `tools/tests/outfit-look.js`

**Interfaces:**
- Consumes: `merge()` and `debug().*.box` from Task 1.
- Produces:
  - `Outfits.debug().back.world` = `{ min: [x,y,z], max: [x,y,z] }`, the world box;
  - `FF.chooseRide(id, persist, loan)`.
- `apply()` may read `Vehicles.current.id` to lift or angle back items per ride. Track it in `applied`, so a ride change re-applies.

- [ ] **Step 1: Write the failing test `backs`.**

  For the classic, meshy and patient riders, each ride in cart, wheelchair, wagon, chair and gurney (`FF.chooseRide(id, false, true)`), and each back item in iv, wings, rocket and cape, read the ride's world box from its visible meshes (`FF.Vehicles.current.show`). Then:

  ```js
  const above = (b.max[1] - Math.max(b.min[1], ride.max[1])) / (b.max[1] - b.min[1]);
  assert.ok(above >= 0.4, `${rider} ${rideId} ${id}: only ${(above * 100) | 0}% shows above the ride`);
  assert.ok(d.back.meshes <= 4 || d.back.glb, `${id}: ${d.back.meshes} meshes`);
  ```

  - `FF_SHOTS` saves `closeUp('back')` and a chase-camera frame for every combination.
  - Rule on `above`: if a ride's own back (for example the office chair's backrest) is taller than the shoulders, compare against the ride's box at the rider's back plane instead, and ledger that as a ruling.

- [ ] **Step 2: Run it.**
  - Run: `node tools/tests/outfit-look.js`
  - Expected: FAIL. On the cart, the cape and wings show well under 40%.

- [ ] **Step 3: Implement.**
  - **iv:** brushed chrome, a clearer bag, a drip chamber.
  - **wings:** about 0.5 m each from the shoulder blades, swept up and out, corrugated texture with a cut-edge band, marker feathers and tape straps.
  - **rocket:** placed high between the shoulder blades so the tanks clear the handle.
  - **cape:** collar and ties at the shoulders, long enough to read, falling back and up behind the shoulders rather than into the frame.
  - Lift or angle per ride where needed.
  - Merge the parts of each code-built item.

- [ ] **Step 4: Run it.**
  - Run: `node tools/tests/outfit-look.js && node tools/tests/wardrobe.js && node tools/tests/rides.js`
  - Expected: PASS.
  - Look at every back close-up and chase frame, and iterate until each item reads clearly and nothing clips.

- [ ] **Step 5: Commit** as "Outfits: remodel back items and lift them clear of every ride".

### Task 3: Characters load only where they appear

**Files:**
- Modify: `src/56e-medic.js`, `src/56h-guard.js`, `src/56i-attendant.js`
- Modify: `tools/tests/web-build.js`

**Interfaces:**
- Each of `Medic`, `Guard` and `Attendant`:
  - gains `wanted(): boolean`. Its rule is the module's existing visibility rule:
    - medic: `isSafety() && SafetyMat.current`;
    - guard: `SPOTS[activeCourse.id] && !isSafety()`;
    - attendant: `activeCourse.id === 'carwash'`.
  - gains `loaded: boolean`, as a getter.
  - keeps `load()`.

- [ ] **Step 1: Write the failing test** in `web-build.js` (served from `dist/`, recording model requests).

  ```js
  // clean save, default course, title for 8 s
  assert.ok(requests.some(u => /models\/guard\.json/.test(u)), 'the guard loads on plaza');
  assert.ok(!requests.some(u => /models\/(medic|attendant)/.test(u)), 'medic and attendant wait');
  // choose carwash
  assert.ok(requests.some(u => /models\/attendant\.json/.test(u)));
  // choose plaza Safety (a stage with a mat)
  assert.ok(requests.some(u => /models\/medic\.json/.test(u)));
  ```

  - **No pop-in mid-run:** delay the attendant's model response by 4 s with `page.route`, choose carwash, launch at once, and advance the run.
    - Assert `FF.Attendant` is not visible while the state is `rolling` or `ragdoll`, even after the model has arrived.
    - Then return to aim and assert it becomes visible.

- [ ] **Step 2: Run it.**
  - Run: `npm run build >/dev/null && node tools/tests/web-build.js`
  - Expected: FAIL on "medic and attendant wait".

- [ ] **Step 3: Implement.**
  - Delete the three `requestIdleCallback(() => load())` boot lines.
  - In each `update()`, replace `if (!loading) load();` with `if (!loading && wanted()) load();`.
  - Add a `shown` gate: a model that arrives while the state is not `title` or `aim` stays hidden until the state next is.
  - The fans are unchanged.

- [ ] **Step 4: Run it.**
  - Run: `npm run build >/dev/null && node tools/tests/web-build.js && node tools/tests/medic-gurney.js && node tools/tests/security-guard.js && node tools/tests/carwash-attendant.js`
  - Expected: PASS.

- [ ] **Step 5: Commit** as "Load the medic, guard and attendant only where they appear".

### Task 4: Cape ripples, wings flap

**Files:**
- Modify: `src/59i-outfits.js` (`update(dt)`, cape and wings builders keep handles to their animated parts)
- Modify: `tools/tests/outfit-look.js`

**Interfaces:**
- Produces `Outfits.debug().motion` = `{ cape: number, wings: number }`:
  - `cape` is the largest vertex offset from rest, in metres;
  - `wings` is the current flap angle in radians, relative to rest.
- Speed comes from `cartBody.linvel()` while seated, and the pelvis velocity after a bail. Wind comes from `Wind` where it is active in Safety.
- Airborne comes from `Aerial.read()?.airborne`.

- [ ] **Step 1: Write the failing test `motion`.**
  - Cape worn on the title, at rest: `cape < 0.002`.
  - After launch and 1 s of rolling at speed: `cape > 0.01`.
  - Wings worn, rolling on the ground: `Math.abs(wings) < 0.02`.
  - While `Aerial.read().airborne`, sample over 0.5 s: the range of `wings` is above 0.15.
  - With `FF.setXray(true)`: no vertex updates (`cape` unchanged across 10 frames).

- [ ] **Step 2: Run it.** Expected: FAIL, because `motion` is undefined.

- [ ] **Step 3: Implement.**
  - Animate on the CPU over the cape's vertices, keeping a rest copy, with amplitude scaled by speed plus wind.
  - The wings rotate about the shoulder hinge with a slow beat while airborne, easing back to rest.
  - Skip all work when the item is hidden.

- [ ] **Step 4: Run** `node tools/tests/outfit-look.js`. Expected: PASS.

- [ ] **Step 5: Commit** as "Outfits: the cape ripples with speed and wind, the wings flap in the air".

### Task 5: The hat flies off, in replays too

**Files:**
- Modify: `src/59i-outfits.js` (flyer object, `knock`, `hatOff`, `showHatOff`, restore in `update`)
- Modify: `src/60-game.js` (call `Outfits.knock` on a tier-3 impact and on a Safety throw)
- Modify: `src/57-replay.js` (record and play the flyer and `hatOff`; restore on close)
- Modify: `tools/tests/outfit-look.js`

**Interfaces:**
- `Outfits.flyer: THREE.Group`, always a child of `scene`, holding a clone of the worn hat's visible group while the hat is off.
- `Outfits.knock(vel: THREE.Vector3)`:
  - Only when a hat is worn, visible and not already off.
  - Hides the head's hat and shows the flyer at the head hat's world transform and world scale.
  - Velocity is `vel` plus 2.5 m/s upwards, with a random spin of about 8 rad/s.
- `Outfits.hatOff(): boolean`.
- `Outfits.showHatOff(off: boolean)` is for replay playback.
- The flyer falls under 9.8 m/s² gravity and settles on `groundAt()`:
  - one bounce at 0.3 restitution;
  - then it rests and stops updating.
- **Restore:** when `G.state` becomes `title` or `aim`, or the Wardrobe changes, the hat returns to the head and the flyer hides.
- **X-ray** hides the flyer.
- **Replay:**
  - `objects()` appends `Outfits.flyer`;
  - `snapshot()` stores `hatOff: Outfits.hatOff()`;
  - `showFrame()` calls `Outfits.showHatOff(a.hatOff)`;
  - closing a replay restores the live `hatOff` and the flyer's transform from the `saved` snapshot.

- [ ] **Step 1: Write the failing test `hatFlies`.**
  - Seed the cone worn, then play a seeded Arcade run (the `playedRun` recipe from `achievement-toast.js`). Pick a `balanceSeed` and charge that break a bone; assert that `FF.run.injuries.some(i => i.tier >= 3)` holds, so the test cannot pass vacuously.
  - At settle:

    ```js
    assert.equal(o.hatOff, true); assert.equal(o.hat.visible, false); assert.equal(o.flyerVisible, true);
    assert.ok(o.flyerY >= o.groundY - 0.01 && o.flyerY < o.groundY + 0.5, 'the hat lies on the ground');
    ```

  - **Replay:** `FF.Replay.open('full')`.
    - `seek(0.1)` gives `hatOff false` and the head hat visible.
    - Seeking to the last frame gives `hatOff true`, with the flyer within 0.05 m of the live resting spot.
    - Close the replay: `hatOff` is true and the flyer is at the live resting spot.
  - **Try-on:** `FF.Wardrobe.tryOn('dome')` shows the dome on the head with the flyer hidden. `endTryOn()` leaves the cone still off and lying where it fell.
  - **X-ray:** `FF.setXray(true)` hides the flyer.
  - **Next attempt:** after Retry, at aim, the cone is on the head and the flyer is hidden.
  - **Big Head:** with `FF.Mutators.force(['bighead'])`, call `FF.Outfits.knock(new FF.THREE.Vector3())`. The flyer's world scale equals the head's world scale within 0.01.
  - **Safety throw:** a run where `RUN.thrownClear` is set also knocks the hat off.

- [ ] **Step 2: Run it.** Expected: FAIL, because `hatOff` is undefined.

- [ ] **Step 3: Implement** per the Interfaces above.
  - Call `Outfits.knock(headVelocity)` in `60-game.js` right after `const tier = injure(...)` when `tier >= 3`, and in the throw path beside `Outfits.bail()` when `RUN.thrownClear`.
  - `headVelocity` comes from `RB.head.linvel()`.

- [ ] **Step 4: Run it.**
  - Run: `node tools/tests/outfit-look.js && node tools/tests/wardrobe.js && node tools/tests/postcard.js && node tools/tests/cliptest.js`
  - Expected: PASS.
  - Watch one replay's frames, saved with `FF_SHOTS`, to confirm the hat leaves the head on the impact frame.

- [ ] **Step 5: Commit** as "The hat flies off on a bone-breaking crash, and in its replay".

### Task 6: Medical File portrait

**Files:**
- Modify: `src/59i-outfits.js` (`portrait()`)
- Modify: `src/55f-stats.js` (header markup and CSS)
- Modify: `tools/tests/medical-file.js`

**Interfaces:**
- `Outfits.portrait(): string | null` returns a 160×160 JPEG data URL of the head and shoulders in the current outfit.
  - Rendered with `closeUp`-style camera placement.
  - The canvas is cropped to the centre square, then scaled to 160 px.
  - Cached by the key `rider|hat|back|film`.
  - Rendered with the x-ray off. While the x-ray is on, it returns the cached portrait or `null`.
  - Returns `null` on any error.
- `Stats` header: `<img class="mf-portrait" src=… width="80" height="80" alt="Your rider">`, only when `portrait()` returns a string.

- [ ] **Step 1: Write the failing test** in `medical-file.js`.
  - Open the file. Assert `img.mf-portrait` exists with `naturalWidth === 160`.
  - Close it, wear the cone, and open it again: the `src` differs.
  - Open again with nothing changed: the `src` is identical (cached).

- [ ] **Step 2: Run it.** Expected: FAIL, because there is no `.mf-portrait`.

- [ ] **Step 3: Implement.**
  - The portrait sits at the left of the header, 80 CSS px, with an 8 px radius and the file's border colour.
  - The phone layout keeps the title on one line.

- [ ] **Step 4: Run** `node tools/tests/medical-file.js && node tools/tests/achievement-toast.js`. Expected: PASS. Look at desktop and iPhone 13 screenshots of the file.

- [ ] **Step 5: Commit** as "Medical File: a portrait of your rider in their outfit".

### Task 7: Release 1.48 and publish

**Files:** `src/00-head.html`, `package.json`, `package-lock.json`, `README.md`, `HANDOFF-REVIEW.md`, `HANDOFF-1.48.md` (new), `index.html`, `dist/`

- [ ] **Step 1: Performance.**
  - Run: `node /tmp/claude-0/s/049570898797/scratchpad/pt/perf.js`, adding a full code-built outfit run (dome, wings and amber, then the cape).
  - Expected: within the Global Constraints budget. If not, fix before going on.
- [ ] **Step 2: Version and docs.**
  - Set 1.48.0 in the three files.
  - README link line `[Version 1.48 release notes](HANDOFF-1.48.md)`. Rewrite the Wardrobe paragraph to cover the new look, the flying hat and the portrait.
  - Point HANDOFF-REVIEW at 1.48.
  - Write `HANDOFF-1.48.md` mirroring 1.47's sections, with `SUITE_RESULT` and `PUBLISH_RESULT` placeholders.
  - Run `npm run build`.
- [ ] **Step 3: Full suite.**
  - Run: `FF_TEST_OUT=<scratch>/suite148 bash tools/run-tests.sh`
  - Expected: `DONE: 47 tests, 0 failed` (46 plus `outfit-look.js`).
- [ ] **Step 4: Screenshot review.**
  - Desktop 1280×720 and iPhone 13: title with outfits, Gear Shop Wardrobe tab, a run with the cape, the crash with the flying hat, the replay, the Medical File.
- [ ] **Step 5: Commit and push** as "1.48.0: outfit look pass, lighter load, moving outfits".
- [ ] **Step 6: Publish.**
  - Call `list_files`, then `publish_files` in patch mode with the changed `dist/` files.
  - Verify sha256 against `sha256sum dist/...`.
  - Fill `PUBLISH_RESULT`, then commit and push "1.48 notes: published".
