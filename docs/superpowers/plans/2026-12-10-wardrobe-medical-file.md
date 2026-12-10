# Rider Wardrobe and Medical File Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a cosmetic Wardrobe (1.45) that spends Gear credits on hats, back props and x-ray film tints,
then a Medical File (1.46) with lifetime stats, a skeleton heatmap and 16 achievements, three of which unlock
Wardrobe items.

**Architecture:**
- Two new data modules, both IIFEs in the game's shared top-level scope:
  - `src/54b-wardrobe.js` (`Wardrobe`): catalogue, ownership, try-on, shop panel.
  - `src/55f-stats.js` (`Stats`): lifetime record, achievements, Medical File dialog.
- One visual module, `src/59i-outfits.js` (`Outfits`), attaches meshes to the rider rig and applies film tints.
- The Gear Shop gains tabs.
- The report functions in `src/60-game.js` call `Stats.record`.

**Tech Stack:**
- three.js, esbuild concatenation (`tools/build.mjs`).
- Node `node:test` with `vm` for unit tests.
- Playwright for browser tests, over local http.
- Meshy CLI 0.4.0 for two GLBs.

**Spec:** `docs/superpowers/specs/2026-12-10-wardrobe-medical-file-design.md`

## Global Constraints

- **Offline build:** one offline `index.html`, with no runtime network calls. The web build splits models
  through `splitGLB` (`tools/build.mjs`).
- **Cosmetics are visual only.** No armour, score or physics effect, and their meshes never collide.
- **Prices (credits):**

  | Hats | Back | X-ray film |
  |---|---|---|
  | Hospital Cap 60 | IV Drip Pole 140 | Classic Navy free |
  | Traffic Cone 80 | Cardboard Wings 160 | Phosphor Green 120 |
  | Crash Test Dummy Dome 120 | Rocket Pack 240 | Thermal Amber 180 |
  | Stunt Visor 150 | | High-Contrast Noir 200 |
  | Golden Crown 350 | | |

  Everything for sale totals 1,800.
- **Golden Crown unlock:** Rank index 10 ("Chief of Crash") or achievement `complete-skeleton`.
- **Achievement-only items, added in 1.46:**
  - Head Bandage (hat): `bone-collector`
  - Ortho Halo (hat): `iron-patient`
  - Hospital Gown Cape (back): `every-ride`
- **Showpiece GLBs:** each one is 250 KB or less with textures at 512 px or smaller. The two together may
  spend at most about 60 Meshy credits. Any rerun needs a new ask with its cost.
- **Storage keys:** `ff-wardrobe-v1` = `{ owned: string[], equipped: { hat, back, film } }` and `ff-stats-v1`.
  Both are validated on read. Unknown ids are dropped; a broken save gives an empty state (film `navy`).
- **Film tints never trip the hot-bone test** (`src/10-core.js:228`). Every tint colour keeps
  `max(g,b) / r ≥ 0.1`, and the broken bone stays its fixed pulsing red.
- **UI:** works at desktop 1280×720 and iPhone 13, by keyboard and controller. Dialogs stop keys reaching the
  game, the way the Gear Shop does today.
- **Each release (1.45, then 1.46):**
  - full suite: `FF_TEST_OUT=<dir> bash tools/run-tests.sh` must report 0 failed;
  - `HANDOFF-1.4x.md`;
  - version bump in `src/00-head.html` (`application-version`), `package.json` and `package-lock.json`
    (two occurrences);
  - README link line and the HANDOFF-REVIEW line;
  - publish to artifact `cb476219-c51a-4213-866a-bbe0f991be28` in patch mode and verify the sha256 values.
- **Commits** end with the session's Co-Authored-By and Claude-Session lines. Push only to
  `claude/brave-babbage-ivkq4f`.

## Review Focus

1. **Try-on, then leave without buying:** Esc, the Done button, or the backdrop. The rider must go back to the
   saved outfit, and nothing may be written. Test: Task 3, step 1, "closing reverts try-on".
2. **Storage write fails during a purchase.** The credits are spent and the item must stay owned and worn for
   the session; it must not vanish. Test: Task 1, "a failed wardrobe write keeps the purchase for the session".
3. **Rider style changes or a Meshy rider finishes loading while an outfit is worn.** The hat must re-fit to
   the new rider; it must not float at the old rider's height. Test: Task 2, "outfit follows rider style
   change".
4. **A report is rendered twice for one run** (count-up re-render, or a quick R retry during the report). That
   run must be recorded once. Test: Task 5, "the same run records once".
5. **Big Head plus Safety helmet plus a hat at the same time.** The hat must sit above the helmet and scale
   with the head. Test: Task 2, "hat clears the helmet under Big Head".

---

## Release 1.45 — Wardrobe

### Task 1: Wardrobe data, `Gear.spend`, unit tests

**Files:**
- Create: `src/54b-wardrobe.js`
- Modify: `src/54-gear.js` (export `spend`)
- Test: `tools/tests/wardrobe.test.mjs`

**Interfaces:**
- Produces:
  - `Gear.spend(cost: number) → boolean`. It re-reads the wallet. It returns false, and writes nothing, when
    `cost` isn't a positive integer or the credits fall short. Otherwise it subtracts, saves and refreshes
    every `[data-gear-balance]`.
  - The `Wardrobe` global, with:
    - `KEY = 'ff-wardrobe-v1'`
    - `ITEMS: {id: {slot: 'hat'|'back'|'film', name, blurb, price|null, unlock?: {rank?: number, achievement?: string}, model?: string}}`
    - `owned(id) → boolean`. `navy` is always owned.
    - `unlocked(id) → boolean`. Reads `Rank.index()` and `Stats?.has(id)` lazily, so either may be missing.
    - `worn() → {hat: id|null, back: id|null, film: id}`, including any try-on.
    - `saved() → the same shape`, without the try-on.
    - `buy(id) → 'bought'|'locked'|'owned'|'short'`. A purchase also wears the item.
    - `wear(id|null, slot)`. Only owned items, or `null` to clear a slot. The film slot can't be cleared.
    - `tryOn(id)`: sets an unsaved override.
    - `endTryOn()`: drops the overrides.
    - `onChange(fn)`: subscribers are told after every change to `worn()`.
    - `panelHTML() → string` and `bindPanel(root)`, used by Task 3.
- The ids are, in catalogue order:
  - `cap`, `cone`, `dome`, `visor`, `crown`, `bandage`, `halo`
  - `iv`, `wings`, `rocket`, `cape`
  - `navy`, `phosphor`, `amber`, `noir`
- `bandage`, `halo` and `cape` are in `ITEMS` with `price: null` and an achievement unlock. Until Stats exists
  (1.46), `unlocked` returns false for them, and `panelHTML` hides locked items that have no price.

- [ ] **Step 1: Write the failing tests** in `tools/tests/wardrobe.test.mjs`. Boot `54-gear.js` and
  `54b-wardrobe.js` in `vm`, the way `career-progress.test.mjs` does. Use a `Rank` stub whose
  `{ index: () => n }` comes from each test, and leave `Stats` undefined. Tests:
  - `fresh save owns only navy`:
    - `owned('navy') === true`, `owned('cap') === false`
    - `worn()` deep-equals `{hat:null, back:null, film:'navy'}`
  - `buy spends credits and wears`:
    - seed wallet `{"credits":100}`
    - `buy('cone') === 'bought'`, then `Gear.balance() === 20` and `worn().hat === 'cone'`
    - the stored `ff-wardrobe-v1` has `owned` containing `'cone'`
  - `short and owned and locked`:
    - with 50 credits, `buy('cone') === 'short'` and the balance stays 50
    - after buying, `buy('cone') === 'owned'`
    - with 1000 credits and rank index 9, `buy('crown') === 'locked'`; at index 10 it returns `'bought'`
  - `achievement-only items cannot be bought`: `buy('halo') === 'locked'` with 1000 credits.
  - `malformed saves`: each of `'{'`, `'null'`, `'{"owned":"cap"}'`,
    `'{"owned":["cap","nope"],"equipped":{"hat":"nope","film":"cap"}}'` boots. The last one gives
    `owned('cap')`, `worn().hat === null`, `worn().film === 'navy'`.
  - `try-on is never saved`:
    - `tryOn('crown')` → `worn().hat === 'crown'`, `saved().hat === null`, the stored value is unchanged
    - `endTryOn()` → `worn().hat === null`
  - `a failed wardrobe write keeps the purchase for the session`: with `failedKey = 'ff-wardrobe-v1'`,
    `buy('cone') === 'bought'`, `owned('cone')` and `worn().hat === 'cone'`. The wallet was debited.
  - `wearing an unowned item is refused`: `wear('cap','hat')` leaves `worn().hat === null`.
  - `Gear.spend rejects bad input`: `spend(0)`, `spend(-5)`, `spend(1.5)` and `spend(99999)` all return false
    and leave the balance unchanged.

- [ ] **Step 2: Run it.** `node --test tools/tests/wardrobe.test.mjs`. Expected: FAIL, Wardrobe is not defined.
- [ ] **Step 3: Implement `Gear.spend` and `src/54b-wardrobe.js`** to the interfaces above. Purchase order is:
  `Gear.spend` first, then the wardrobe write. A failed write keeps state in memory and sets a session-only
  flag, like Gear's `sessionOnly`. Listen for the `storage` event on `KEY`, like Gear does.
- [ ] **Step 4: Run it.** Expected: PASS. Also run `node --test tools/tests/career-progress.test.mjs`, which
  loads 54-gear.js. Expected: PASS.
- [ ] **Step 5: Commit** `Wardrobe data and Gear.spend`.

### Task 2: Outfits on the rider, plus the two Meshy showpieces

**Files:**
- Create: `src/59i-outfits.js`, `assets/crown.glb`, `assets/rocket-pack.glb`
- Modify: `tools/build.mjs`; `src/60-game.js` (call sites); `src/10-core.js` (grade uniform); `src/35-meshy-rider.js`
- Test: `tools/tests/wardrobe.js` (browser; started here, finished in Task 3)

**Interfaces:**
- Consumes:
  - `Wardrobe.worn()`, `Wardrobe.onChange(fn)`, `Wardrobe.ITEMS`
  - `RV.head.g`, `RV.chest.g`, `safetyGear`, `settings.rider`, `xrayMat`, `MeshyRider`, `loadModel`, `hasModel`
- Produces:
  - The `Outfits` global, with:
    - `apply()`: rebuilds visibility from `Wardrobe.worn()`, the rider style, the helmet and the x-ray state.
    - `setXray(on: boolean)`
    - `bail(at: THREE.Vector3)`: Rocket Pack sparks.
    - `rider()`: the current fit key, `'classic'|'meshy'|'patient'`.
  - On `window.FF` (`src/60-game.js:1971`): `Wardrobe` and `Outfits`.
  - In `GradeShader`: a new uniform `uXrayTint: vec3`, default `(0.26,0.5,1.0)`. The film ramp at
    `src/10-core.js:231` uses it in place of the literal. The bone glow keeps `vec3(0.8,0.92,1.0)` blended 50%
    toward the tint.
  - Model ids `meshy-crown-glb` and `meshy-rocket-glb`, embedded with `optional(...)` and added to the `models`
    split list.

- [ ] **Step 1: Generate the showpieces.**
  - Use the meshy-3d-generation skill: `make` with `--async`, then `wait`; one model each. Report
    `consumed_credits`.
  - Prompts:
    - "chunky stylized golden royal crown, red and blue jewels, game prop, low poly, clean bevels"
    - "small retro rocket jetpack, twin red fins, chrome nozzles, worn straps, stylized game prop"
  - Shrink with `npx @gltf-transform/cli`: `simplify` and `resize --width 512 --height 512`. Make sure there is
    no Draco or meshopt compression, since the game's loader has no decoder for either. Each GLB must be
    250 KB or less.
  - Add both to `tools/build.mjs`.
- [ ] **Step 2: Write the failing browser test** in `tools/tests/wardrobe.js`. Serve `index.html` over
  `http.createServer` like `friends-board.js`. Seed `ff-safety-gear-v1` `{"credits":2000}`. Seed
  `ff-wardrobe-v1` with `owned` holding cone, crown, iv and amber, and those worn. Seed `ff-rank-v1` with
  `{"xp":6000}`. Then, through `window.FF`:
  - `outfit meshes attach`: the hat and back meshes have `visible === true` and their parents are
    `RV.head.g` / `RV.chest.g`, exposed as `FF.Outfits.debug()` → `{hat:{visible,parent}, back:{…}}`.
  - `hidden in x-ray`: after `FF.setXray(true)` both are invisible, and the grade uniform `uXrayTint` equals
    the amber tint. After `setXray(false)` they show again.
  - `outfit follows rider style change`: the hat's world Y on `classic` differs from `meshy` by the per-rider
    offset (not equal), and after each switch the hat sits within 0.12 m above the head bone's top. Wait for
    `MeshyRider` to load.
  - `hat clears the helmet under Big Head`: in Safety mode with `helmet` level 1 and the `bighead` mutator
    forced, the hat's bounding-box minimum Y is at least the helmet's maximum Y minus 0.02. The hat's world
    scale equals `Mutators.headScale()` within 1%.
  - `showpiece loads`: the crown mesh has a GLB-sourced child (`userData.glb === true`). With the GLB script
    tag removed before boot (a second page), the crown falls back to the code-built version with no console
    error.
- [ ] **Step 3: Run it** with `npm run build && node tools/tests/wardrobe.js`. Expected: FAIL (no `FF.Outfits`).
- [ ] **Step 4: Implement `src/59i-outfits.js`.**
  - Each item is one `THREE.Group` built at boot.
    - Code-built items use `std(...)`, `RoundedBoxGeometry` and lathe/cylinder geometry, with cast shadows.
    - Showpieces load through `loadModel(new OutfitLoader(), id)`, scaled to the item's fit box, with the
      code-built fallback shown until then and kept if loading fails.
  - The fit table holds per rider `{hat: {y, z, s}, back: {y, z, s}}` and a `helmetLift`.
  - Visibility follows this rule: `!xray && worn[slot] === id`. Ghost and replay riders are separate objects,
    so they get nothing.
  - Call sites:
    - `apply()` from the rider-style code (`src/60-game.js:1267-1287`) and `updateSafetyGear`
    - `setXray` from `setXray` (`src/60-game.js:877`)
    - `bail()` where Arcade bails and where Safety throws clear (find them by the bail meter and "throw clear"
      code)
  - Rocket sparks reuse the existing spark/particle pool. Look for the function behind impact sparks; don't
    add a new one.
  - The film tint sets `xrayMat.uniforms.uColor`, the Meshy rider's `ghost` material colour (exported setter
    `MeshyRider.setXrayColor(color)`), and `grade.uniforms.uXrayTint`.
  - Tint values (rim `uColor` / film tint; every one passes the hot-bone ratio):

    | Film | rim | film tint |
    |---|---|---|
    | navy | today's | today's |
    | phosphor | `(0.35,1.0,0.45)` | `(0.3,0.9,0.4)` |
    | amber | `(1.0,0.62,0.22)` | `(1.0,0.6,0.25)` |
    | noir | `(0.92,0.92,0.92)` | `(0.55,0.55,0.55)` |

- [ ] **Step 5: Run it.** Expected: PASS. Take screenshots with
  `FF_SHOTS=/tmp/claude-0/s/049570898797/scratchpad/wardrobe node tools/tests/wardrobe.js`: each hat and back
  item on classic and meshy at 1280×720, and each film over the same frozen x-ray frame. Look at every one:
  nothing floats, clips through the face or looks cheap, and the red bone is as readable as on navy.
- [ ] **Step 6: Commit** `Wardrobe outfits on the rider, film tints, crown and rocket pack`.

### Task 3: Gear Shop tabs, Wardrobe panel, try-on and preview

**Files:**
- Modify: `src/54-gear.js` (`buildShop`, `open`), `src/54b-wardrobe.js` (`panelHTML`, `bindPanel`), `src/60-game.js:1433,1474`, `src/00-head.html` (only if a title style is needed)
- Test: `tools/tests/wardrobe.js` (extend)

**Interfaces:**
- Produces: `Gear.open(onChange?, tab?: 'safety'|'wardrobe')`. With no tab, it opens on the last tab used
  (kept in memory), or on `'wardrobe'` when `!isSafety() && !Career.active`.
- Tabs are `button[role=tab]`, `[data-gear-tab="safety"|"wardrobe"]`, with arrow-key movement between them.
  The panels are `[role=tabpanel]`.
- Wardrobe rows are `[data-ward="<id>"]`. Each row's button reads one of:
  - `Buy · N`
  - `Wear`
  - `Wearing`
  - its unlock text: "Reach Chief of Crash" / "Earn Complete Skeleton"

  Selecting a row's name area tries the item on. The receipt line says "Trying on <name>. Buy to keep it.".
- The phone preview button `#ward-preview` shows only when `matchMedia('(max-width: 640px)')`. It hides the
  dialog (adds `.peek`, with opacity 0 and pointer events off) until the next pointerdown or keydown.
- The Wardrobe tab adds `.gear-shop.wardrobe`:
  - lighter backdrop (`#070f1940`, no blur);
  - on desktop, the dialog sits at the right (`margin-right: 24px`) so the title rider is visible.

- [ ] **Step 1: Extend the browser test:**
  - `arcade title shows the shop`: in Arcade on the title, `#gearbtn` is visible. Clicking it shows the
    `wardrobe` tab selected (`aria-selected="true"`).
  - `buy and keep`: click Buy on `cap` → `Wearing`, and the balance text drops by 60. Reload, and
    `FF.Wardrobe.worn().hat === 'cap'`.
  - `closing reverts try-on`: select the `visor` row (not owned) → `worn().hat === 'visor'`. Press Escape →
    the dialog is closed, `worn().hat === 'cap'`, and the stored `ff-wardrobe-v1` is unchanged. Repeat for the
    Done button.
  - `locked crown`: with rank xp 0, the crown row button is disabled and reads "Reach Chief of Crash".
  - `film tab`: Wear `amber` → `worn().film === 'amber'`.
  - `keys stay in the shop`: pressing R and P with the shop open leaves `FF.state() === 'title'` and the pause
    menu closed.
  - `save export carries the wardrobe`: a `SaveFile` encode and decode round-trip keeps `ff-wardrobe-v1`.
  - Screenshots of both tabs at desktop and at iPhone 13, including `.peek`.
- [ ] **Step 2: Run it.** Expected: FAIL (no tabs).
- [ ] **Step 3: Implement.** Gear's current content moves into the safety panel unchanged. Wardrobe renders
  through `Wardrobe.panelHTML()`, wired by `Wardrobe.bindPanel(panel)`. The shop's `close` event calls
  `Wardrobe.endTryOn()` and then `Outfits.apply()`. The title button loses its `hidden` condition.
- [ ] **Step 4: Run** `node tools/tests/wardrobe.js` (PASS) and `node tools/tests/responsive-layout.js` (PASS).
  Look at the screenshots at both sizes.
- [ ] **Step 5: Commit** `Gear Shop tabs and the Wardrobe panel`.

### Task 4: Release 1.45

- [ ] **Step 1:** Run `npm run build`, then the full suite into
  `/tmp/claude-0/s/049570898797/scratchpad/suite-145`. Expected: `DONE: N tests, 0 failed`. Note the size of
  `index.html` against 1.44 (13.4 MB): the growth should be about 0.5 MB or less.
- [ ] **Step 2:** Version 1.45.0 in all four places. Write `HANDOFF-1.45.md` with the Meshy credits consumed.
  Add a Wardrobe paragraph to the README and update both link lines.
- [ ] **Step 3:** Commit `1.45.0: Rider Wardrobe` and push.
- [ ] **Step 4:** Publish:
  - `list_files`
  - `publish_files` in patch mode, with only the changed files, `shared_live:"public"`,
    `artifact_title:"Fracture Fest"`, and `base_version` = the live version (1.44 is `1796899212-c2aa`)
  - check the live sha256 values against `dist/`
  - commit "1.45 notes: published" and push

---

## Release 1.46 — Medical File

### Task 5: Stats record and achievements

**Files:**
- Create: `src/55f-stats.js`
- Modify: `src/60-game.js` (`showReport` at line 1089, `showSafetyReport` at 1003, `window.FF`), `src/54b-wardrobe.js` (no change needed if `unlocked` already reads `Stats?.has`)
- Test: `tools/tests/medical-file.test.mjs`

**Interfaces:**
- Produces the `Stats` global, with:
  - `KEY = 'ff-stats-v1'`
  - `record(entry) → { earned: Array<{id, name, unlocks?: string}> }`, where `entry` is
    `{ runId: string, mode: 'arcade'|'safety', course: string, ride: string, score: number, bill: number, fractures: number, bones: string[], maxAir: number, combo: number, calledLong: boolean, fullHouse: boolean }`
  - `sync() → earned[]`: grants achievements that the save can prove (see below).
  - `has(id) → boolean`
  - `data() → read-only copy`
  - `ACHIEVEMENTS: Array<{id, name, blurb, unlocks?}>`
- The record shape:
  `{ v: 1, since: 'YYYY-MM-DD', runs: {arcade, safety}, score, bill, fractures, bones: {key: n}, maxAir, combo, courses: {id: n}, rides: {id: n}, lastRun: string, got: {id: 'YYYY-MM-DD'} }`.
- `bones[]` holds the bone keys broken this run, in the same key space as `skeletonSVG`/`boneColor`. Rib keys
  like `ribs-L-5` count as `ribs-L`.
- The 16 ids, with their checks:

  | id | check |
  |---|---|
  | `first-admission` | runs ≥ 1 |
  | `regular` | runs ≥ 50 |
  | `frequent-flyer` | runs ≥ 250 |
  | `bone-collector` | ≥ 10 distinct bone keys |
  | `complete-skeleton` | every key in `Stats.SKELETON_KEYS`, exported from a list the test also uses |
  | `hang-time` | `maxAir ≥ 3.0` |
  | `chain-reaction` | `combo ≥ 8` |
  | `called-it` | any `calledLong` |
  | `full-house` | any `fullHouse` |
  | `every-course` | every `Object.keys(COURSES)` in `courses` |
  | `every-ride` | every `Vehicles.list()` id in `rides` |
  | `gold-circuit` | `sync`: the Gear wallet's `milestoneClaims` has `gold` |
  | `iron-patient` | `sync`: Iron's record reaches lap 3 |
  | `season-finale` | `sync`: `Career.stars()` equals the maximum |
  | `chief-of-crash` | `sync`: `Rank.index() === 10` |
  | `top-of-board` | `sync`: Friends places you first on a day where at least one friend played |

  For the four `sync` checks, read through lazy `typeof X !== 'undefined'` guards.
- The `hang-time` threshold of 3.0 s gets checked in Step 5 against recorded `maxAir` from
  `tools/tests/bullet-doubles.js` logs. If fewer than 1 run in 20 of a good player reaches 3.0, use the 90th
  percentile, rounded down to 0.5 s.

- [ ] **Step 1: Write the failing unit tests** in `tools/tests/medical-file.test.mjs`. Boot `54-gear.js`,
  `54b-wardrobe.js` and `55f-stats.js` with stubs for `COURSES`, `Vehicles`, `Rank`, `Career` and `Iron`.
  Tests:
  - `first run`: `record(arcadeEntry)` returns `earned` containing `first-admission`, and
    `data().runs.arcade === 1`.
  - `the same run records once`: recording the same `runId` twice leaves runs at 1 and the second call
    returns `earned: []`.
  - `bones accumulate and ribs fold`: two runs with `['femur-L','ribs-L-5']` and `['femur-L']` give
    `bones['femur-L'] === 2` and `bones['ribs-L'] === 1`.
  - `bone-collector unlocks the bandage`: ten distinct keys → `has('bone-collector')`,
    `Wardrobe.unlocked('bandage') === true`, and `earned[i].unlocks === 'bandage'`.
  - `complete-skeleton unlocks the crown below rank 11`: all `SKELETON_KEYS` with `Rank.index()` 3 →
    `Wardrobe.unlocked('crown') === true`.
  - `sync grants from an old save`: seed a wallet whose `milestoneClaims` holds `["gold"]` and set the Rank
    stub to index 10 → `sync()` earns `gold-circuit` and `chief-of-crash`, and a second `sync()` returns `[]`.
  - `malformed stats boot`: `'{'`, `'null'`, `'{"bones":[]}'` and `'{"runs":{"arcade":-3}}'` give zero counts.
  - `numbers are clamped`: an entry with `score: NaN`, `maxAir: -1` or `bill: 1e20` doesn't corrupt totals.
    Ignore non-finite values and cap each per-run value at 10,000,000.
- [ ] **Step 2: Run** `node --test tools/tests/medical-file.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement `src/55f-stats.js`.**
- [ ] **Step 4: Wire `record` into both report functions.**
  - `runId` is `RUN.admitted.getTime() + ':' + activeCourse.id`.
  - Skip when `Tutorial.active` is true.
  - Build `bones` from `RUN.injuries`' keys, mapped through the existing bone-key mapping that `boneColor`
    uses.
  - `calledLong`: the called shot paid as a long shot this run. Read it from `CalledShot`'s run state; if it
    isn't exposed, add `CalledShot.paidLong()`.
  - `fullHouse` is `Boolean(RUN.dress?.full)`.
  - Add an `achievementsHTML(earned)` line under the report's existing rank block: "Achievement: Name". If an
    item was unlocked, add " · unlocks <item> in the Wardrobe".
- [ ] **Step 5: Run** the unit test (PASS) and `node tools/tests/settle-report.js` (PASS). Check the
  hang-time threshold as described above.
- [ ] **Step 6: Commit** `Lifetime stats and achievements`.

### Task 6: The Medical File screen

**Files:**
- Modify: `src/55f-stats.js` (dialog), `src/60-game.js` (`skeletonSVG(color = boneColor)` signature, title button), `src/00-head.html` (`#statsbtn` next to `#gearbtn`)
- Test: `tools/tests/medical-file.js`

**Interfaces:**
- Consumes: `skeletonSVG(color: (key) => string|null)`. The default argument keeps every current call working.
- Produces:
  - `Stats.open()`: opens `dialog.medical-file` and calls `sync()` first.
  - On `window.FF`: `Stats`.
- **Heatmap colour:** 0 breaks gives `null` (the default bone colour). For n > 0, interpolate from `#ffb3a8`
  at 1 to `#c4001a` at `max`.
- **Layout:**
  - header "Medical File · Patient #<first 6 of a hash of since>" and "Since <d Mon yyyy>"
  - totals row: Runs, Fractures, Bill (`$` with `fmt`), Longest air (`x.x s`), Best combo (`×n`)
  - skeleton with a legend
  - "Most broken": top 3 as `name ×n`
  - achievements list: earned ones with their date, locked ones greyed with the condition and any unlock
- **Empty state:** "No admissions yet. Crash something."
- **Keys:** stopped like the Gear Shop. Esc and the Done button close it.

- [ ] **Step 1: Write the failing browser test** in `tools/tests/medical-file.js` (local http):
  - `title button opens the file`: `#statsbtn` is visible in Arcade and in Safety; clicking it shows the
    dialog.
  - `seeded stats show`: seed `ff-stats-v1` with runs 12, `bones: {'femur-L': 5, 'skull': 1}` and `got`
    holding `first-admission`. The totals show "12". The `femur-L` element's stroke is `#c4001a`. "Femur" heads
    the most-broken list. First Admission shows a date.
  - `empty state`: with no key, the empty text shows and nothing throws (no `pageerror`).
  - `a run records`: play one quick Arcade run through `FF.advance`, the way `settle-report.js` does → the
    report shows "Achievement: First Admission". Open the file → Runs reads 1.
  - `save export carries stats`: a round trip keeps `ff-stats-v1`.
  - Screenshots at desktop and at iPhone 13.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node tools/tests/medical-file.js` and `node tools/tests/responsive-layout.js`. Expected:
  PASS. Look at the screenshots.
- [ ] **Step 5: Commit** `Medical File screen`.

### Task 7: Achievement-only Wardrobe items, and release 1.46

**Files:**
- Modify: `src/54b-wardrobe.js` (show unpriced items once unlocked), `src/59i-outfits.js` (bandage, halo, cape models and fits)
- Test: `tools/tests/wardrobe.js` (extend)

- [ ] **Step 1: Extend the test:**
  - `achievement items appear`:
    - with `got['iron-patient']` seeded, the `halo` row shows with a `Wear` button (owned when unlocked,
      price `null`);
    - wearing it shows the halo mesh;
    - without the achievement, the row reads "Earn Iron Patient".
- [ ] **Step 2: Run it** (FAIL), **implement** (an unlocked unpriced item counts as owned), **run it** (PASS).
  Take screenshots of the three new items on classic and meshy.
- [ ] **Step 3: Release 1.46**, as in Task 4: full suite at 0 failed, version 1.46.0, `HANDOFF-1.46.md`, a
  README paragraph for the Medical File, commit, push, publish, sha256 check, "1.46 notes: published".
