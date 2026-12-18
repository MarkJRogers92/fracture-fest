> **Archived review.** Use [the shared project instructions](AGENTS.md) for the current source and release process.

**Current review** · [2.11.0](HANDOFF-2.11.0.md). The brief below is historical.

# Fracture Fest 1.12 — handoff for an outside review

See [the 1.33 handoff](HANDOFF-1.33.md), [the 1.33.1 review](HANDOFF-1.33.1.md), [the 1.34 Safety targets notes](HANDOFF-1.34.md) and [the 1.35 web build and polish notes](HANDOFF-1.35.md) for the subsequent review and changes.

> **Update for 1.32:** the top three changes from the 1.12.1 review (bail warning, held flips finishing, landing visible in flight) shipped in 1.13 (`HANDOFF-1.13.md`). The review's remaining fixes (flight hint, settle camera, phone impact view, Career Retry default, title layout, charge prompt, black trees) shipped in 1.14 (`HANDOFF-1.14.md`). Called Shot, the readable X-ray (navy film, red broken bone, label on the bone, contact flash and crack mark), Bullet Time doubles and the report and splash polish shipped in 1.15 (`HANDOFF-1.15.md`). The review's medium feature, Set Dressing, shipped in its smallest form in 1.16, together with Called Shot long shots and the X-ray ring and rail-scar fixes (`HANDOFF-1.16.md`). 1.17 took Set Dressing to the Freight Yard and the Skyline Parkade, added the wet floor prop, and gave Daily Shift a fixed set from the date, as the review suggested (`HANDOFF-1.17.md`). 1.18 added set-piece combos, prop stunt contracts and the replay postcard (`HANDOFF-1.18.md`). 1.19 reworked Safety Trials around a crash mat, a timed brace ring, a landing card and a reacting paramedic (`HANDOFF-1.19.md`). 1.20 made the Car Wash a real final Safety stage and put Meshy fans in the crowd's front row (`HANDOFF-1.20.md`). 1.21 added the Daily Drill to Safety Trials and sent the medic over to check on the rider after every crash (`HANDOFF-1.21.md`). 1.22 made the crosswind visible, gave the drill a credit reward and added The Patient, a second Meshy rider (`HANDOFF-1.22.md`). 1.23 added the Windbreaker, a weekly drill board and a wind-aware landing ring (`HANDOFF-1.23.md`). 1.24 added two more Meshy fans and rebuilt the block spectators with legs, shoes, hair and hands, and gave some of them cardboard signs (`HANDOFF-1.24.md`). 1.25 added a Meshy security guard who blows his whistle and chases the cart off the start deck (`HANDOFF-1.25.md`). 1.26 added a Meshy Car Wash attendant, a security-camera view of the guard's chase and a gurney carry-off after a knockout (`HANDOFF-1.26.md`). 1.27 walks Safety Trials runs through three steps (launch, ride, land) and stops Space on the approach from starting an early brace (`HANDOFF-1.27.md`). 1.28 throws the rider clear of the cart at the edge in Safety, names each stage's goal, and fixes the guide's wording (`HANDOFF-1.28.md`). 1.29 gives Space and the arrows one job each in the air (brace, move), turns the body head up by itself, and shows the Land step one instruction at a time (`HANDOFF-1.29.md`). 1.30 brings air skill back without the double duty: ← → line you up, ↑ ↓ tip your body, the throw tumbles you forward, and how you land scales the hit (`HANDOFF-1.30.md`). 1.31 adds three landing judges to the crash-mat stages and a Rider Rank that every mode feeds, with credits and trail colours as rewards (`HANDOFF-1.31.md`). 1.32 is a polish pass: the phone HUD no longer stacks panels on top of each other, the tumble camera comes in front of walls, and the air hint stops repeating the air card (`HANDOFF-1.32.md`). The notes below describe 1.12.

This document is for a reviewer who has not seen the project. It explains what the game is, how the code is organised, what the latest release added, and where the known weak spots are. It ends with the review being asked for and the format the answer should take.

This historical review covered branch `claude/brave-babbage-ivkq4f`. Each release also has its own changelog, from `HANDOFF-1.3.md` to `HANDOFF-1.90.md`, and `README.md` is the player guide. Where this document and the code disagree, the code is right.

---

## 1. The game

Fracture Fest is a slapstick physics game in the browser. A rider sits in a shopping cart (or a wheelchair) at the top of a course. The player charges a launch, rolls down, bails at the lip and ragdolls into scenery. A hospital-style ER report then scores the damage. The tone is cartoon: stylised x-ray bone breaks, a crowd that cheers, the rider complaining about each injury. The graphic impact effects can be switched to a milder setting.

The intended platforms are desktop Chrome first, with touch controls and a standard gamepad on all screens. The longer-term aim is a paid release, probably on Steam. Because of that, first impressions, game feel and retention matter as much as content.

### Modes

| Mode | Goal | Notes |
| --- | --- | --- |
| **Crash Arcade** | The most damage points | Bail timing, air tricks (flips, rolls, spins), a combo multiplier up to 8×, crowd hype up to ×1.4, and repeated breaks of the same bone paying less (fatigue). Per-course challenges, stunt contracts and toggleable mutators (Moon Day, Rocket Cart, Bouncy Castle, Glass Bones, Big Head, Bullet Time). |
| **Safety Trials** | Reach a green landing checkpoint with as little damage as possible | Braking, bracing, mid-air body turning, a brace reserve, Perfect Brace timing, and safety skills that pay credits. Medals are Bronze, Silver or Gold. Credits buy gear in the Gear Shop. Stages unlock in a set order. |
| **Iron Patient** | Survive as many Safety stages as possible on one health bar | Stages loop, and from lap 2 a crosswind gets stronger every lap. |
| **Daily Shift** | Beat the day's target score | The same course, mutators and target for everyone on that date. Streaks and a Monday-to-Sunday weekly board. |
| **Career** (new in 1.12) | Earn stars from 24 contracts in 4 chapters | Each contract fixes the mode, course, ride and sometimes a mutator, and has three goals. Each goal met is a star. Stars open chapters at 9, 22 and 38 (72 stars is the maximum), unlock career-only paints, and pay Gear credits. |

### Content

- **Courses** (`activeCourse.id`):
  - Civic Center Steps (`plaza`)
  - Freight Yard (`loading-dock`)
  - Drainpipe Skatepark (`skatepark`)
  - Skyline Parkade (`garage`), with a moving car
  - Suds City Car Wash (`carwash`): a ski jump with a brush tunnel
  - Mercy General Ramp (`ramp`): wheelchair only
- **Rides:**
  - **Shopping cart.**
  - **Wheelchair.** It turns on the spot and has its own records and ghosts.
- **Rider models:**
  - **"Shaggy"**, a rigged Meshy GLB skinned onto the physics bodies.
  - **Classic**, a procedural model with animated expressions.
- **Progression systems:**
  - Arcade stars, which unlock paints and mutators.
  - Gear Shop credits and levels: helmet, pads, armour, Reflex Training.
  - Safety medals.
  - Career stars.
  - Ghosts of the best run per course, mode, ride and mutator set.
- **Presentation:**
  - Time of day that keeps advancing as you play, with cloud shadows and lens flare.
  - Crowds and hype.
  - Light trails in slow motion.
  - Sampled sound effects and voice lines.
  - Replay with scrubbing and best-trick replay.
  - Clip export to video (new in 1.12).

---

## 2. Technology and build

| Part | Version | Role |
| --- | --- | --- |
| three.js | 0.187.0 | Rendering, post-processing (bloom, GTAO), GLB loading |
| @dimforge/rapier3d-compat | 0.21.0 | Physics (WASM, inlined) |
| esbuild | 0.28.2 | Bundling and minification |
| @fontsource (Bungee, Inter, Permanent Marker) | 5.3.1 | Fonts, inlined as base64 |

```sh
npm ci
./build.sh                                   # node tools/build.mjs → index.html
python3 -m http.server 8038 --bind 127.0.0.1 # for development and tests
```

- **Output.** `index.html` is a single offline file of about 7.9 MB. It contains the JS bundle, the Rapier WASM, fonts, the rider GLB (`assets/rider.glb`, 1.3 MB, as base64) and the sound samples (`assets/sfx/*.mp3`, as base64 JSON). It opens straight from disk with no server.
- **How the bundle is built** (`tools/build.mjs`):
  1. Every `src/*.js` file is read in **filename sort order** and concatenated into **one ES module**. The files are not separate modules: they share one top-level scope, so a later file can use an earlier file's `const`. Top-level `await` is used.
  2. Before the first file of each labelled group, the build inserts `await __bootStep(progress, label)`. This yields to the browser so the splash screen's loading bar can paint.
  3. esbuild bundles the result (`format: esm`, targets chrome105/safari16/firefox115, minified).
  4. `src/00-head.html` (all the markup and CSS) is filled in with the fonts, assets, script and licence notices.
- **Query flags.**
  - `?nointro` skips the splash gate and the tutorial.
  - Automated browsers (`navigator.webdriver`) skip both too, unless `?tutorial` is present.
- **The `window.FF` debug handle** exposes most systems (G, RUN, Replay, Career, Tutorial, UI, Aerial and others).
  - `FF.advance(seconds, fps, render)` steps the simulation.
  - `FF.key(code, type)` sends key events.
  - These two are what the tests use.

---

## 3. Architecture

### 3.1 Module map

Files load in this order. A number with a letter (`55a`) sorts after the bare number (`55`).

| File | Size | Responsibility |
| --- | --- | --- |
| `00-head.html` | 49 KB | All markup: splash, title, mode/course/ride pickers, HUD, touch controls, pause dialog (3 panes), report, replay bar, Gear Shop. All CSS. The inline boot/tip script. |
| `10-core.js` | 28 KB | Renderer, scene, composer (bloom, GTAO), helpers (`V3`, `clamp`, `damp`), materials |
| `11-lighting.js` | 11 KB | Sun, time of day, cloud shadows, lens flare, window lights |
| `19-backdrop.js` | 14 KB | Sky dome, distant terrain and skyline |
| `20-level.js` | 47 KB | Course descriptor format; Civic Center Steps and Freight Yard; shared props; ground-height estimates |
| `21`–`24` | 14–30 KB each | Skatepark, Parkade (moving car), Car Wash (conveyor and brushes), Hospital Ramp |
| `30-rider.js` | 31 KB | Rider bodies and joints, cart, poses (`SEAT_POSE`), `poseRiderInCart` |
| `35-meshy-rider.js` | 6 KB | Skins the Shaggy GLB onto the physics parts |
| `36-vehicles.js` | 10 KB | Ride definitions (cart and wheelchair handling) |
| `37-mutators.js` | 3 KB | Mutator definitions; `Mutators.force()` override used by Daily and Career |
| `40-physics.js` | 9 KB | Rapier world, collision groups, contact event plumbing |
| `50-injury.js` | 20 KB | Turns contacts into injuries (tiers 1–5, by body part); scoring; base audio graph (`AU`: compressor, dry bus, `streamTap()` for clip audio) |
| `50b-sfx.js` | 7 KB | Sampled sound playback |
| `54-gear.js` | 11 KB | Gear Shop: wallet, items, kits (Agile, Balanced, Armored), dialog |
| `55-missions.js` | 7 KB | Course challenges; `finishCourseRun` (records, best, previous) |
| `55a-contracts.js` | 10 KB | Arcade stunt contracts (per-course optional goals) |
| `55b-daily.js` | 11 KB | Daily Shift seed, streak, weekly board |
| `55c-unlocks.js` | 5 KB | Arcade stars, paints, mutator unlocks; career paints |
| `55d-career.js` | 13 KB | Career contracts, chapters, stars, board UI, result section |
| `56-safety.js`, `56b`, `56c` | 6–9 KB | Safety stages and medals; body turning and landing forecast; Iron Patient |
| `57-replay.js` | 27 KB | Snapshot recording, scrubbing, cameras, best trick, clip export (MediaRecorder) |
| `57b-ghost.js` | 10 KB | Best-run ghost: storage, tube, live race |
| `58-feedback.js` | 12 KB | Impact sound layers, debris, stylised blood and marks |
| `58b-ui.js` | 10 KB | Menu sounds, delegated feedback listeners, spatial controller navigation |
| `59-aerial.js` | 12 KB | Air control: steering, reserve, tricks input, landing ring, `landIn()` |
| `59b`–`59d` | 4–8 KB | Trick detection and naming; motion trails; crowd |
| `59e-tutorial.js` | 7 KB | Two-part guided tutorial step machine |
| `60-game.js` | **96 KB, about 1,570 lines** | Everything else: run state machine, input (keyboard, touch, gamepad), camera, the report, pause menu, title screen, settings, the main loop, boot end |

### 3.2 Run state machine (`G.state` in `60-game.js`)

`title` → `rolling` (charged and launched, in the cart) → `ragdoll` (bailed or thrown) → `settle` (the body has stopped; reaction plays) → `report` → back to `title`, or a retry straight into `rolling`.

Pausing is a `<dialog>` (`#pause`) laid over any state. Replay is a mode of the report screen.

### 3.3 Main loop

- **`frame()`.**
  - It runs on `requestAnimationFrame` and calls `update(dt)`, `Tutorial.update(dt)`, the camera, `composer.render()`, then `Replay.captureFrame()` when a clip is recording.
- **`update(dt)`.**
  - Real time is multiplied by `G.timeScale`, which is the lowest of the slow-motion, hit-stop, Bullet Time and tutorial scales.
  - The result is split into fixed physics substeps of at most **1/120 s**: `n = ceil(simDt / (1/120))`.
  - Air control, gear and injury checks run inside the substeps, so replays and ghosts can reproduce them.
- **Determinism.** It is only approximate: bone choice and some cosmetic details use `Math.random`.

### 3.4 Persistence (localStorage)

Every key is versioned. Saves must never be broken by an update; add optional fields or migrate.

| Key | Contents |
| --- | --- |
| `ff-settings-v1` | Quality, rider model, time of day, volume, impact detail, landing guide, motion, ghost, rumble… |
| `ff-best-v2` | Arcade best scores |
| `ff-course-records-v1` | Per-course, mode, ride and mutator records and challenge clears |
| `ff-safety-records-v1` | Medals and burden per stage |
| `ff-safety-gear-v1` | Wallet, gear levels, kit, one-time campaign claims |
| `ff-ghost-v1` | Ghost runs |
| `ff-daily-v1` | Daily Shift results, streak, weekly history |
| `ff-iron-v1` | Iron Patient best |
| `ff-career-v1` | `{ stars: {contractId: 0–3}, pick }` |
| `ff-mutators-v1`, `ff-paint-v1`, `ff-ride-v1` | Last selections |
| `ff-clock-v1` | The advancing time-of-day clock |
| `ff-tutorial-v1` | Tutorial done flag |

---

## 4. What 1.12 added

Full detail is in `HANDOFF-1.12.md`. In short:

1. **Splash and loading.**
   - Animated logo, a progress bar driven by the build's boot steps, and rotating tips.
   - Shader warm-up, then a "press any key" gate.
   - The title screen has the rider idling in the cart (breathing, glancing, waving) under a close-up camera.
2. **Menus.**
   - Synth sounds for hover, click, toggle, back, open and close.
   - Animations when screens appear.
   - Full controller navigation by spatial focus, with repeat on held directions.
   - A pause menu with Resume, Restart, Settings, Controls, Tutorial and Quit panes.
3. **Tutorial.**
   - Two parts (Arcade, then Safety). Time slows almost to a stop at each step until the player does the action.
   - It runs on the first launch only (unless there are returning-player saves) and can be replayed from the pause menu.
4. **Crash camera and feel.**
   - A slow-motion side close-up cuts in on the run's biggest x-ray break.
   - A zoom punch on other breaks, longer hit-pauses, and a chase camera that lags in ragdoll.
   - Controller rumble scaled by impact speed.
5. **Settle reactions.**
   - After the body comes to rest it clutches the worst injury and rocks, drags itself on its arms if a leg is broken, gives a dazed thumbs-up after a clean landing, or stays down if knocked out.
   - These are soft springs and torques kept under the injury thresholds.
6. **Report flourish.** The score counts up, diagnoses slide in, a verdict or medal stamp slams down, and a NEW RECORD banner shows.
7. **Career season 1.** 24 contracts, 4 chapters, stars, credits, career paints, and a **Next contract** flow on the report.
8. **Replay clip export.**
   - MediaRecorder records a 2D-canvas copy of each frame plus the master audio bus.
   - It saves MP4 (H.264) where available, else WebM, with a watermark and a 1280 px width cap.
   - Inside the claude.ai artifact viewer it saves through `window.claude.use('downloads')`; elsewhere through an anchor download.

---

## 5. Testing

There is no unit-test framework. Verification is by **Playwright scripts** that drive the real build headless through `window.FF`.

### How to run

- **Location.** The scripts are in `tools/tests/`.
- **Setup.**
  - They need `playwright` and Chromium.
  - They expect a server on `http://127.0.0.1:8038/` serving the built `index.html`.
- **Where to run them from.** Run them from a scratch directory: screenshots and the saved clip are written to the current directory.

```sh
python3 -m http.server 8038 --bind 127.0.0.1 &       # from the repo root
mkdir -p /tmp/ff-out && cd /tmp/ff-out
node /path/to/fracture-fest/tools/tests/regress.js   # ends by printing ERRORS [...]
```

### The scripts

| Script | What it checks |
| --- | --- |
| `regress.js` | **The main regression.** Every mode × ride × course combination plus a Daily run. Prints each result and ends with `ERRORS [...]`. It must print `ERRORS []`. |
| `splash.js` | Splash timing and the gate. Launch Chromium with `--disable-blink-features=AutomationControlled` if you want the gate to show. |
| `titlecams.js` | Title camera framing per course (screenshots) |
| `tuttest.js` | The tutorial end to end (loads `?tutorial`) |
| `padtest.js` | Controller menu navigation, using a fake `navigator.getGamepads` |
| `reacttest.js`, `reactmeasure.js` | Settle reactions: screenshots, and hand-to-injury distances |
| `reportshot.js` | Report count-up, stamp and banner screenshots |
| `cliptest.js` | Clip export. Check the file with `ffprobe` afterwards. |
| `careertest.js` | Career stars, chapter gating, mutator contracts, leaving Career |

`tools/balance-harness.js` can be pasted into the browser console for single physics runs: `runOnce(power, {course, yaw, perfectBail, airKeys, flail})`.

### Limits of this testing

- Headless rendering uses SwiftShader (software WebGL). Frame rates there say nothing about real performance.
- Real-time features (the count-up, clip length) run slower in tests than in a real browser.
- The tests show that nothing throws and that the flows complete. They do **not** judge feel, difficulty, readability or fun. Nobody outside the project has played 1.12 yet.
- Mobile Safari, Firefox and low-end GPUs have not been tested in this release.

---

## 6. Known issues, risks and technical debt

These are honest notes from the author of 1.12, roughly by importance.

1. **`60-game.js` is a 96 KB god file.** Input, camera, report HTML, pause, title, settings, the loop and boot all share one scope with many `let` globals. It is the most likely place for regressions and the hardest to change safely.
2. **One shared scope across all files.** The concatenation build means any file can reach any earlier file's top-level names. There are no import boundaries, so dependencies are implicit and order-dependent. Renaming anything needs a project-wide search.
3. **No committed automated checks until now.** The test scripts have just been moved into `tools/tests/`. There is no CI, no lint and no type checking. Most scripts print and take screenshots rather than assert, and `regress.js` only collects page errors.
4. **Physics determinism.** `Math.random` is used in injury and cosmetic choices, so ghosts and replays are snapshot-based rather than re-simulated. Results vary run to run, which makes balance testing noisy.
5. **Balance has not been played.** Career score targets, star thresholds, credit payouts (8 per career star) and the difficulty of the tutorial's timing were all set from simulation runs and reasoning, not playtests.
   - Examples to sanity-check: *Chief of Medicine* asks for 80,000 on the plaza, *The Big One* 75,000 on the car wash, *Full House* 18 injuries.
6. **The tutorial depends on heuristics.**
   - Steps advance on signals such as `canHuck()` and `Aerial.landIn() < 0.6`. Unusual play (no bail, a missed landing, pausing mid-step) may leave a card up longer than it should.
   - It forces the cart, the plaza and Arcade, which overrides the player's choices.
7. **Settle reactions are physics hacks.** Springs and torques on a ragdoll can look odd at some angles, on stairs, or when wedged against props. The crawl in particular is crude: alternating reaches with pulls on the chest and pelvis.
8. **Clip export varies by browser.**
   - MP4 through MediaRecorder exists only in recent Chromium and Safari; others get WebM.
   - Capture runs at the render rate. A slow machine produces choppy clips, and a hidden tab produces nothing.
   - The artifact-viewer path (`claude.use('downloads')`) has only been reasoned about, not tested end to end.
   - There is no GIF export, though GIF was asked for.
9. **Rumble** uses `vibrationActuator.playEffect('dual-rumble')`, which works only in Chromium. Elsewhere it silently does nothing (intended).
10. **Accessibility.** There is a Reduce motion setting and controller and keyboard navigation. Missing:
    - remappable controls
    - subtitles for voice lines
    - a colour-blind check of red/green cues (the ghost race, Safety landing ring, Feet first / Head first)
    - screen-reader labelling beyond basic ARIA on star rows
11. **Bundle size.** 7.9 MB in one file, much of it base64 (which adds about a third). That is fine offline, but slow to share and to load on mobile.
12. **Platform.** "Steam" is the stated goal, but there is no desktop wrapper (Electron, Tauri), no save location outside localStorage, no export or import of saves, and no Steam features (achievements, cloud saves).
13. **Content and IP.** All courses and characters are original. The rider GLB was generated with Meshy. The licences of the bundled libraries and fonts are embedded in the build.

---

## 7. What is still planned

These were requested and not started:

- **Rider customisation**: hats, outfits, accessories, probably Meshy-generated parts attached to the rider's bones, unlocked by stars or credits.
- **More rides**: hospital bed (long, rolls straight, tips sideways), mobility scooter (slow, motorised, heavy), office chair (spins, five castors).
- **More courses**, plus a **sandbox** where props can be placed and launch settings saved.
- **Career season 2**, using the new rides and courses.
- **Music**: the owner will handle this.

---

## 8. What I would like the review to do

Please review the code and design, then propose concrete improvements. Priorities, in order:

1. **Correctness and robustness.** Bugs, race conditions and state leaks between runs, especially:
   - `startRun` / `openCoursePicker` / pause / replay transitions
   - `Mutators.force` being cleared correctly when leaving Daily or Career
   - the tutorial ending in every exit path
   - the splash gate
   - focus handling when dialogs open and close
   - saves surviving bad or old localStorage data
2. **Player experience in the first ten minutes.** Read the tutorial (`59e-tutorial.js`), the splash and title (`00-head.html`, the end of `60-game.js`) and the report flow as a new player would.
   - What is confusing? What is slow? What would make someone refund?
3. **Game feel.** Review the crash camera, hit-pause, rumble and settle reactions in `60-game.js` (search for `crashCut`, `fovKick`, `rumble(`, `startReaction`, `settleReaction`).
   - Are the timings and magnitudes sensible? What would make the crashes funnier and more readable?
4. **Career design and balance.** Review `CONTRACTS` in `55d-career.js`:
   - the goal variety, difficulty curve, chapter thresholds and rewards
   - which contracts are dull, too hard, too easy or redundant
   - what season 2 should contain
5. **Architecture.** Propose a **safe, incremental** plan to break up `60-game.js` and reduce reliance on the shared scope, without a big-bang rewrite and without breaking the single-file offline build.
   - Say which seams to cut first.
6. **Testing.** Propose the smallest useful automated safety net: assertions in `regress.js`, a smoke test for every menu path, a CI job, maybe a seeded RNG for repeatable physics.
7. **Performance.** Point out likely hot spots: per-frame allocations, `querySelector` in loops, unnecessary DOM writes, shadow and post-processing cost on low-end GPUs, and the size of the base64 payload.
8. **The planned features** in section 7. Suggest designs that fit the existing systems: how rides plug into `36-vehicles.js`, how cosmetics attach to `35-meshy-rider.js` and `30-rider.js`, and how a sandbox could reuse the course descriptor format in `20-level.js`.

### Rules any proposed change must respect

- It must still build to **one offline `index.html`** that opens from disk: no CDN, no server, no runtime network calls.
- **Saves must stay compatible.** Do not rename `ff-*` keys or change stored shapes without a migration.
- **Touch, keyboard and gamepad** must all keep working on every screen. **Reduce motion** must keep turning off shake, flashes and menu animation.
- The two modes keep their identities: Arcade rewards damage, Safety rewards avoiding it.
- Keep everything original: no recreation of an existing game's characters, levels or look.
- Keep edits under `src/` and `tools/` so a rebuild reproduces them. Never hand-edit `index.html`.

---

## 9. Format for the answer

Please reply in this structure:

1. **Top 5 findings**, most important first. Each one should give:
   - the file and function (or line)
   - what is wrong or weak
   - why it matters to a player or to maintenance
   - the fix
2. **Bugs**: a table with columns *Severity (high / medium / low)*, *Where*, *What happens*, *How to reproduce*, *Fix*.
3. **First-ten-minutes notes**: what a new player would feel, in order of play, with suggested changes.
4. **Feel and balance tuning**: specific numbers to change (for example "`RUN.cutV * 1.15` → `1.3`"), each with a reason.
5. **Career review**: per-chapter comments, contracts to cut or change, and 6–10 proposed season-2 contracts in the same `C(ch, id, name, brief, mode, course, ride, goals, mutators)` form.
6. **Refactor plan**: numbered steps, each small enough for one commit, with how to verify each one.
7. **Test plan**: what to add first and the assertion for each.
8. **Patches**: for anything you are confident about, give unified diffs against the current files. Keep each diff small and self-contained.

Mark anything you have not checked against the code as an assumption.
