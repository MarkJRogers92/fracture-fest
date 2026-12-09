# Fracture Fest — handoff for an outside review (1.32)

This is a briefing for another AI model or developer who will review Fracture Fest and make improvements. It covers what the game is, how it is built and tested, the rules the project follows, and where the open problems are. For player-facing detail, read `README.md`. Each release since 1.3 has its own changelog: `HANDOFF-1.3.md` to `HANDOFF-1.32.md`. Where any document disagrees with the code, the code is right.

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

**Tests.** Start a local server first, because `careertest.js` and `tuttest.js` load the game over HTTP:

```sh
python3 -m http.server 8038 --bind 127.0.0.1 &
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
| `60-game.js` | The game loop and state machine, bail and launch, camera, HUD updates, reports, the `window.FF` test hook (2,100 lines: the biggest refactor candidate) |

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

A typical test opens `index.html`, drives a run with `FF.advance` and asserts on `FF.run` or the DOM. The game's own requestAnimationFrame loop keeps running in real time between harness calls. Assertions after `FF.advance` are exact; screenshots taken after a `waitForTimeout` are only roughly timed.

## Rules this project follows

- **One offline file.** No network requests at runtime, no CDNs, no external fonts. New assets get embedded by `tools/build.mjs`.
- **Polished and not dense.** The owner's standing request: on-screen text short and plain, one instruction at a time, no repeated hints, nothing stacked on top of anything else, on desktop or phone. Check every UI change at both sizes (`tools/tour.js`).
- **Tests move with the code.** Every behaviour change gets an acceptance test or an update to one. Run the whole suite before a release, not only the tests near the change. Never weaken or skip a test to get a pass: if a test's assumption is out of date, fix the assumption and say so in the changelog.
- **Each release writes a changelog** (`HANDOFF-x.y.md`). It covers what changed and why, with numbers where tuning changed (distances, timings), and the tests that changed. Bump the version in three places: `src/00-head.html` (`application-version`), `package.json` and `package-lock.json`. Update `README.md` when players would notice the change. Add a line to the header of `HANDOFF-REVIEW.md`.
- **Make the smallest change that fixes the problem.** Keep per-course tuning in the course definition (e.g. `huckLift` and `bailLift` on the Car Wash) rather than special cases in `60-game.js`.
- **Game content is original.** No recreating an existing game's names, characters, art or levels.

## Open problems and suggestions

These are ranked by how much a player would notice. Each one says how sure we are.

1. **People outside the owner's organization may not be able to open the published game.** The artifact service couldn't review the 13 MB single file. The likely cause is the size and the many embedded `data:` URIs (the base64 GLB models, fonts and sounds). Splitting the models into separate files is the likely fix, which means moving off one file or loading the assets from sibling files. That is a product decision for the owner. *Confirmed by the publish warnings; the cause is not confirmed.*
2. **The phone portrait HUD is still crowded.** 1.32 removed the overlaps the tour found: injury feed vs combo, security camera vs air card, brace ring vs air card. But the top of the screen still holds the logo, Settings, score, called-shot chip, combo, crowd meter and feed. Locked Safety course cards still wrap to three lines. A simpler phone HUD would help, for example folding the crowd meter into the combo pill. *Seen in tour screenshots.*
3. **`60-game.js` is 2,100 lines.** The camera (`updateCamera`, `settleView`, `chaseReach`), the bail and launch flow, and the report builders (`showReport`, `showSafetyReport`) are natural modules to split out. Keep behaviour identical and let the suite prove it. *Code review.*
4. **The Called Shot verdict may resolve on a mid-air contact.** One Skyline Parkade tour shot showed "ER asked for feet · landed tailbone" while the air card was still up. The rider may have clipped a parked car on the way down, which would count as landing, or the verdict may fire too early. Check `src/59f-called.js` against the first ground contact. *Seen once; not reproduced in a deterministic run.*
5. **The tumble camera can still lose the rider.** 1.32 added a pull-in, which steps the camera in front of whatever blocks its line to the chest, down to 2.2 m. If the blocker is closer to the rider than that, the camera keeps its distance and the rider stays hidden. A side-switch, like the settle camera's, would cover that case. *Code review; a deterministic probe found the rider hidden in 2 of about 400 sampled airborne frames on the Parkade, Mercy ramp, Steps and Freight Yard.*
6. **The title menu at 720 px is tall.** The Daily Shift card and the challenge list scroll under the sticky start row. It works, but a laptop player sees half a card. Collapsing the Daily Shift card to a single line until it is opened would help. *Seen in tour screenshots.*
7. **Dusk courses are dark.** Drainpipe Skatepark and Mercy General Ramp run at dusk by default, and in the tour some frames were dark enough to lose the rider against the background. A rim light or a raised exposure in dusk lighting is worth testing. *Seen in tour screenshots at the `balanced` quality setting.*
8. **The suite takes about 30 minutes.** The tests run four at a time in software WebGL. Sharing one browser per batch, or rendering less (`render=false` is already used for most steps), would shorten it. Some tests depend on landing distances (`set-dressing.js` tries several launch strengths): any physics or launch tuning needs a full run. *Measured.*

## How to judge a change

- Run the suite (`tools/run-tests.sh`), and confirm every line in `summary.txt` says `exit=0`.
- Run `node tools/tour.js desktop` and `node tools/tour.js phone`. Look at every shot for overlaps, cut-off text and walls in front of the rider, and confirm no console errors are printed.
- For tuning changes, write a small probe that runs each course at a few launch strengths and prints distances or counts before and after. Put the numbers in the changelog.
