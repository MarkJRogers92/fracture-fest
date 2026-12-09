# Fracture Fest — handoff for an outside review (1.33.1)

This is a briefing for another AI model or developer who will review Fracture Fest and make improvements. It covers what the game is, how it is built and tested, the rules the project follows, and where the open problems are. For player-facing detail, read `README.md`. Each release since 1.3 has its own changelog: `HANDOFF-1.3.md` to `HANDOFF-1.33.1.md`. Where any document disagrees with the code, the code is right.

## What it is

An offline browser game. You ride a shopping cart (or a wheelchair) down a course, bail out at the lip and score points for the injuries. It is one HTML file with no server, no network calls and no install. The source modules are concatenated and bundled into `index.html` (about 13 MB), with fonts and the Meshy character models embedded as base64.

- **Engine:** three.js 0.187 for rendering, Rapier 0.21 (`@dimforge/rapier3d-compat`) for physics, esbuild for the bundle.
- **Modes:**
  - **Crash Arcade:** score points from injuries, tricks, props and combos.
  - **Safety Trials:** the reverse. Land on a crash mat with the least damage, judged by three judges.
  - **Career:** 24 contracts in four chapters, mixing both modes.
  - **Extras:** Daily Shift, Daily Drill, Iron Patient, a guided tutorial, replays with clip and postcard export, ghosts, mutators, a Gear Shop and a Rider Rank that every mode feeds.
- **Courses:** Civic Center Steps (`plaza`), Freight Yard (`loading-dock`), Drainpipe Skatepark (`skatepark`), Skyline Parkade (`garage`), Suds City Car Wash (`carwash`), and Mercy General Ramp (`ramp`), which is wheelchair only.
- **Input:** keyboard, standard gamepad and touch, with a full phone layout.

## Quick start

```sh
npm install                      # three, rapier, fonts, esbuild
(cd tools/tests && npm install)  # Playwright 1.62 for the tests
node tools/build.mjs             # writes index.html
open index.html                  # or serve the folder; both work
```

**Tests.** From 1.33 onward, the suite opens the built HTML directly. Install the test browser or set `FF_CHROMIUM_PATH` to a compatible Chromium executable.

```sh
npx --prefix tools/tests playwright install chromium
tools/run-tests.sh   # about 30 minutes; results in tools/test-results/summary.txt
```

**Screenshot tour.** This captures every screen at a desktop size (1280 × 720) or an iPhone 13 size, and prints console errors:

```sh
node tools/tour.js desktop   # or phone; shots go to tools/tour-shots/
```

Headless Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL. The test files already pass these flags.

## Source map (`src/`, concatenated in file-name order)

| Files | What they hold |
|---|---|
| `00-head.html` | Page shell, all base CSS, HUD and menu markup, the splash and loading tips, the version `<meta>` |
| `10-core.js`, `11-lighting.js`, `19-backdrop.js` | Renderer, post-processing, `$()` helper, settings, sky, sun clock, skyline |
| `20-level.js` … `24-ramp.js` | Courses: geometry, colliders, props, per-course hooks (`camera`, `titleCamera`, `huckLift`, `bailLift`, `lipName`, …) |
| `30-rider.js`, `35-meshy-rider.js`, `36-vehicles.js` | Ragdoll body (Rapier joints), Meshy skinned rider, cart and wheelchair |
| `40-physics.js`, `50-injury.js`, `50b-sfx.js` | Physics world, injury model and scoring, sound |
| `54-gear.js` … `55e-rank.js` | Gear Shop, challenges, contracts, Daily Shift, unlocks, Career, Rider Rank |
| `56-safety.js` … `56i-attendant.js` | Safety Trials: stages, air control and judges, Iron Patient, crash mat, medic, Daily Drill, wind, guard, car wash attendant |
| `57-replay.js`, `57b-ghost.js` | Replays, clip and postcard export, best-run ghost |
| `58-feedback.js` … `58c-scars.js` | Hit feedback, menu and controller UI, surface scars |
| `59-aerial.js` … `59g-dressing.js` | Air time, tricks, trails, crowd, Meshy fans, tutorial, Called Shot, Set Dressing |
| `59h-camera.js` | Aim, tumble, impact and settle camera positions and sightline checks |
| `60-game.js` | Game loop, state machine, bail and launch, HUD, reports and test hooks |

**Game states** (`G.state`): `title` → `aim` → `rolling` → `ragdoll` → `settle` → `report`. Release from the cart happens in `releaseRider()`. Since 1.31.1 a pressed bail locks in (`G.bailQueued`) and goes at the lip (`stepQueuedBail()`).

**Save data** is in `localStorage`, under versioned keys: `ff-settings-v1`, `ff-best-v2`, `ff-course-records-v1`, `ff-career-v1`, `ff-rank-v1`, `ff-safety-records-v1`, `ff-safety-judges-v1`, `ff-safety-gear-v1`, `ff-daily-v1`, `ff-drill-v1`, `ff-iron-v1`, `ff-ghost-v1`, `ff-replay`, `ff-dressing-v1`, `ff-mutators-v1`, `ff-paint-v1`, `ff-ride-v1`, `ff-tutorial-v1` and `ff-clock-v1`. Change a save's shape only with a new key or a migration: players have saves going back to 1.3.

## Test harness

`window.FF` exposes the game to Playwright. The most-used members are:
- `FF.advance(seconds, fps, render)`: steps the simulation deterministically.
- `FF.key(code, 'keydown'|'keyup')`: sends a key.
- `FF.G`: game state.
- `FF.RB`: ragdoll bodies.
- `FF.cart`, `FF.course`, `FF.run` (the current run's record), `FF.camera`, `FF.courseGroup`.
- Systems: `FF.Aerial`, `FF.SafetyAir`, `FF.SafetyMat`, `FF.Rank`, `FF.Career` and `FF.Dressing`, among others.

URL flags:
- `?nointro` skips the splash.
- `?balanceSeed=<text>` seeds the randomness, so runs repeat.

Open the offline build, set `FF.manualFrames = true` to stop the live loop, and drive the simulation with `FF.advance`. The screenshot tour uses this mode so a slow screenshot cannot advance past a bail cue. CSS transitions and the report's count-up retain their normal clocks.

## Rules this project follows

- **One offline file.** No network requests at runtime, no CDNs, no external fonts. New assets get embedded by `tools/build.mjs`.
- **Polished and not dense.** The owner's standing request: on-screen text short and plain, one instruction at a time, no repeated hints, nothing stacked on top of anything else, on desktop or phone. Check every UI change at both sizes (`tools/tour.js`).
- **Tests move with the code.** Every behaviour change gets an acceptance test or an update to one. Run the whole suite before a release, not only the tests near the change. Never weaken or skip a test to get a pass: if a test's assumption is out of date, fix the assumption and say so in the changelog.
- **Each release writes a changelog** (`HANDOFF-x.y.md`). It covers what changed and why, with numbers where tuning changed (distances, timings), and the tests that changed. Bump the version in three places: `src/00-head.html` (`application-version`), `package.json` and `package-lock.json`. Update `README.md` when players would notice the change. Add a line to the header of `HANDOFF-REVIEW.md`.
- **Make the smallest change that fixes the problem.** Keep per-course tuning in the course definition (e.g. `huckLift` and `bailLift` on the Car Wash) rather than special cases in `60-game.js`.
- **Game content is original.** No recreating an existing game's names, characters, art or levels.

## Follow-up items

The camera, Called Shot, phone HUD, dusk and title-screen findings from 1.32 are covered in [the 1.33 release notes](HANDOFF-1.33.md); the 1.33.1 review is in [HANDOFF-1.33.1.md](HANDOFF-1.33.1.md). Three questions remain.

- An earlier artifact host reported a review warning for the single embedded HTML. The original handoff did not establish the cause. Verify public access from a signed-out session when deploying this build.
- `set-dressing.js` can lose its saved layout on an instant reload when the suite runs four tests at once (Chromium hands localStorage writes to the browser process late). It passes alone. A sturdier reload check would make the parallel suite reliable.
- The fixed course-by-course Called Shot payout tiers predate contact-based judging. A broader balance study would be needed to recalibrate their odds. The current tests exercise each requested body part, the miss path and the score multiplier.

## How to judge a change

- Run the suite (`tools/run-tests.sh`), and confirm every line in `summary.txt` says `exit=0`.
- Run `node tools/tour.js desktop` and `node tools/tour.js phone`. Look at every shot for overlaps, cut-off text and walls in front of the rider, and confirm no console errors are printed.
- For tuning changes, write a small probe that runs each course at a few launch strengths and prints distances or counts before and after. Put the numbers in the changelog.
