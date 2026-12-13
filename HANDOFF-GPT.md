# Fracture Fest 2.2.2 | Outside review

This is a briefing for another AI model or developer picking up Fracture Fest. It covers:

- what the game is;
- how to build and test it;
- the rules the project follows;
- what the last few releases changed;
- what is open;
- how to hand work back.

`HANDOFF.md` is the full project handoff and `README.md` is the player guide. Each release has its own changelog, from `HANDOFF-1.3.md` to `HANDOFF-2.2.2.md`. Where any document disagrees with the code, the code is right.

## 1. Where things stand

| | |
|---|---|
| Version | [2.2.2](https://fracture-fest.markjrogers92.chatgpt.site) · See owner’s deployment record for live status. |
| Earlier development source | `github.com/MarkJRogers92/fracture-fest`, development branch `claude/brave-babbage-ivkq4f`. |
| Base for your work | Reconcile this complete 2.2.2 project with any later development changes before starting. Record the base and resulting tree. |
| Tests | See the [2.2.2 verification notes](HANDOFF-2.2.2.md#verification) for coverage and remaining checks. |
| Last speed check | 1.70 versus 1.60, mid-crash in iPhone 13 emulation. Civic Center Steps 7.83 ms (−0.4%), Airport Baggage Claim 7.40 ms (−1.3%) |

## 2. The game

See [the camera notes](HANDOFF-2.2.2.md) for the controller update. Read [the voice fix](HANDOFF-2.2.1.md) before the 2.2 notes. Start with [the 2.2 notes](HANDOFF-2.2.md) for the Arcade report and launch voices. Read [the dialogue notes](HANDOFF-2.1.1.md) for 2.1.1 and [the 2.1 notes](HANDOFF-2.1.md) for mode selection and input. **Read [the 2.0 notes](HANDOFF-2.0.md)** for the latest venues, physics changes, challenges and save behavior. See [the 1.81 notes](HANDOFF-1.81.md) for the menu, Safety rules and development checks. [1.80](HANDOFF-1.80.md) covers the survival tour, Bulk Barn, post-impact controls, crash effects and FF TV. [1.71.1](HANDOFF-1.71.1.md) records the final Claude release, including the Gutterball recording.

Fracture Fest is a slapstick physics game in the browser. A rider sits in a shopping cart (or a wheelchair, wagon, office chair or gurney) at the top of a course. The player charges a launch, rolls down, bails at the lip and ragdolls into the scenery. A hospital-style ER report then scores the damage, with X-ray bone breaks, a crowd and a complaining rider. The tone is cartoon. It targets desktop Chrome first, with touch controls and a standard gamepad on every screen.

- **Engine:** three.js 0.187, Rapier 0.21 (`@dimforge/rapier3d-compat`), esbuild. There is no framework; plain JS modules are concatenated in file-name order.
- **Modes:**
  - **Crash Arcade:** score damage, with tricks, combos, hype, Called Shot, mutators and Set Dressing.
  - **Safety Trials:** roll the cart or chair, then cross the marked line or land the rider on the mat within the injury limits. It has judges, plus Iron Patient and the Daily Drill.
  - **Daily Shift:** the same run for everyone that day, with a friends board that works by shared codes.
  - **Other:** Career, a tutorial, Rider Rank, Rider Wardrobe, the Medical File with achievements, save export and import, replays with clip and postcard export, and ghosts.
- **Courses** (`id`, file):

  | Course | id | File |
  |---|---|---|
  | Civic Center Steps | `plaza` | `20-level.js` |
  | Freight Yard | `loading-dock` | `20-level.js` |
  | Drainpipe Skatepark | `skatepark` | `21-skatepark.js` |
  | Skyline Parkade | `garage` | `22-garage.js` |
  | Suds City Car Wash | `carwash` | `23-carwash.js` |
  | Mercy General Ramp (wheelchair only) | `ramp` | `24-ramp.js` |
  | Final Sale Mall | `mall` | `25-mall.js`, `25a-glass.js` |

- **Characters:** Meshy GLB models in `assets/*.glb`:
  - the Shaggy rider and The Patient;
  - a medic;
  - a security guard;
  - a Car Wash attendant;
  - five fans;
  - two Wardrobe items.
- **Sounds** include 51 effects and ambient loops plus 260 recorded report lines. Regular interleaves written-only material between recorded turns. See the [1.80 notes](HANDOFF-1.80.md).

## 3. Build

```sh
npm ci                            # three, rapier, fonts, esbuild
npm ci --prefix tools/tests       # Playwright 1.62.1 for the tests
npx --prefix tools/tests playwright install chromium   # or set FF_CHROMIUM_PATH
npm run build                     # node tools/build.mjs
```

The build writes two things, and **both are committed**:

- **`index.html`** (about 19.5 MB): one offline file with everything embedded (models, fonts, Rapier wasm, sounds as base64). It opens straight from disk with no server and makes **no network calls**.
- **`dist/`**: the web build that gets published.
  - `index.html` (about 312 KB) and `game.js` (1.9 MB);
  - `rapier.wasm`;
  - `models/<name>.json` plus a `<name>-0.jpg` texture each;
  - `sfx/*.mp3` and `voice/*.mp3`.

  The build pulls each model's images out to separate files. A `SHIPPED` list tells the page which files exist.

Always rebuild before committing. A reviewer will check that rebuilding your source gives exactly your committed `index.html` and `dist/`, byte for byte. Don't rebuild while tests are running.

## 4. Code map (`src/`, concatenated in name order)

| Files | What |
|---|---|
| `00-head.html` | Page, all CSS, HUD and menu markup, splash. The version is `<meta name="application-version">`. |
| `10-core.js`, `11-lighting.js`, `12-look.js`, `14-warm.js`, `19-backdrop.js` | Renderer, seeded randomness, lighting and sun clock, the baked look (shading, bevels, contact shadows), shader warm-up, skyline |
| `20-level.js` … `25a-glass.js` | Courses. A course is an entry in `COURSES` with `id`, `name`, `start`, `lip`, `build`, `groundAt` and optional hooks (`step`, `update`, `reset`, `onHit`, `ride`, `bed`, `enter`, `camera`, …). |
| `30-rider.js`, `35-meshy-rider.js`, `36-vehicles.js`, `37-mutators.js` | Ragdoll (Rapier joints), Meshy skin, rides, mutators |
| `40-physics.js`, `50-injury.js`, `50b-sfx.js` | Physics world; injuries and scoring plus the synthesized audio (`AU`); recorded sounds (`SFX`) |
| `54-gear.js` … `55f-stats.js` | Gear Shop, Wardrobe, challenges, Daily Shift, friends board, unlocks, Career, Rider Rank, stats |
| `56-safety.js` … `56i-attendant.js` | Safety Trials, Iron Patient, crash mat, medic, Daily Drill, wind, **guard (`56h-guard.js`)**, attendant |
| `57-replay.js`, `57b-ghost.js` | Replay and exports, ghosts |
| `58-feedback.js` … `58e-toast.js` | Impact feedback, menus and controller navigation, scars, save transfer, achievement pop-up |
| `59-aerial.js` … `59j-ambient.js` | Air control and tricks, crowd, fans, tutorial, Called Shot, Set Dressing, camera (`59h`), outfits, ambient motion |
| `60-game.js` | Game loop, state machine, HUD, reports, settings and the `window.FF` test hook |

**Run flow** (`G.state`): `title` → `aim` → `rolling` → `ragdoll` → `settle` → `report`.

- **`ragdoll` to `settle`:** once the body has been still for 1.3 s (`G.stillT`).
- **`settle` to `report`:** after 1.1 s, or 1.8 s with a reaction. A guard ticket can add up to 1 s more (1.56). A key press during `settle` skips straight to the report.
- **Characters under the report:** while the report is up, `update()` returns early. Characters still busy (the medic, the attendant, the guard) keep updating through `medicTail` in the main loop.

**Save data** is in `localStorage` under versioned `ff-*-v1`/`-v2` keys. Players have saves going back to 1.3, so never rename a key or change its shape in place. To change a format, add a new key and migrate.

## 5. Tests

- **One test:** `node tools/tests/<name>.js`. Most honour `FF_TEST_HTML=<path>` to test another build.
- **Full suite:** `FF_TEST_JOBS=3 FF_TEST_OUT=<dir> bash tools/run-tests.sh`.
  - Run time varies with concurrency and the available GPU. Keep timing comparisons separate from the suite.
  - It writes `<dir>/summary.txt` (`name exit=0` per test, then `DONE: 70 tests, 0 failed`) and a log per test.
  - It runs every `tools/tests/*.js` and `*.test.mjs` except six manual probes: `padtest`, `reactmeasure`, `reacttest`, `reportshot`, `splash`, `titlecams`.
- **WebGL in headless Chromium** needs `--use-angle=swiftshader --enable-unsafe-swiftshader`. The tests already pass these.
- **Test hook (`window.FF`):**
  - **Timing:** `FF.manualFrames = true`, then `FF.advance(seconds, fps, render)` steps the game deterministically.
  - **Input:** `FF.key('Space')` / `FF.key('Space', 'keyup')`.
  - **State:** `FF.G`, `FF.course`, `FF.cart`, `FF.run`, `FF.RB` (ragdoll bodies, e.g. `FF.RB.pelvis`), `FF.texts` (pop-up words).
  - **Systems:** `FF.Guard`, `FF.Replay`, `FF.Warm`, `FF.SFX`, `FF.Mall`, `FF.Glass`, `FF.Gear` and more.
  - **URL flags:** `?nointro` skips the splash; `&balanceSeed=<text>` makes the physics repeatable.
- **Speed:** `node tools/perf-compare.js OLD.html NEW.html [course ...]` measures frame time mid-crash on an emulated iPhone 13 at the Performance setting.
  - **Reading it:** drop round 0, average rounds 1–3 and compare **means**. Software rendering is about ±20% noisy.
  - **Budget:** stay within **+10%** of the previous release.
  - **Timing your own probe:** let the browser paint between frames. Drawing many frames in one go stalls software rendering and shows slow frames the game never has; this caused the false "slow burst" reported in 1.54.
- **Shader stalls:** `tools/tests/first-crash-warm.js` fails if any shader is built during a course's first crash. Anything new that stays hidden until a crash is warmed by `Warm` (`src/14-warm.js`). A template kept out of the scene needs `Warm.keep(template)`.
- **Screenshots:** `node tools/tour.js desktop` or `node tools/tour.js phone` captures every screen. Check every visible change at **desktop 1280×720 and iPhone 13**, and look at the images yourself.

## 6. Rules

- **One offline file.** No runtime network requests, CDNs or web fonts. New assets go in `assets/` and the build embeds them.
- **Never make anything look worse.** Every change should improve how the game looks or how fast it runs.
- **Short, plain on-screen text.** One instruction at a time, nothing stacked on top of anything else, on desktop or phone.
- **Test first.** Write the failing test, watch it fail, then make the change. Run the **whole** suite before handing back, not just the tests near your change.
- **Never weaken, skip or delete a test to get a pass.** If a test's assumption is genuinely out of date, narrow it so it keeps its original intent, say why in the test's header comment, and explain it in the changelog. 1.56 did this to `security-guard.js` (its chase checks now apply only while the guard is chasing).
- **Smallest change that fixes the problem.** Per-course tuning belongs in the course descriptor, not in special cases in `60-game.js`.
- **Original content only.** Don't recreate an existing game's names, characters, art or levels.
- **No paid generation** (ElevenLabs, Meshy) without the owner quoting the cost and agreeing to it. Ask rather than add new generated assets.
- **No AI model names** or identifiers in commits, code or docs, and no personal details of the owner.

## 7. Each release

1. Bump the version in `src/00-head.html` (`application-version`), `package.json` and `package-lock.json` (two places).
2. Write `HANDOFF-1.xx.md` in the style of the recent ones, such as `HANDOFF-1.55.md` and `HANDOFF-1.56.md`. Cover:
   - what the player gets;
   - how it works;
   - decisions and what was tried and dropped;
   - numbers (sizes, timings, frame times before and after);
   - tests added or changed;
   - the suite result.
3. Update the version link at the top of `README.md` and any player-facing text. Update the range in the header of `HANDOFF-REVIEW.md`. Update the "Where things stand", open ideas and history sections of `HANDOFF.md`.
4. Rebuild, run the full suite (0 failed), check speed and screenshots.

The owner publishes through ChatGPT Sites. Return development changes only. Do not deploy to either platform or change sharing.

## 8. Recent releases (read these notes before touching these areas)

- **1.55:** `Warm` draws hidden effects and models off screen on quiet screens, so the first crash builds no shaders. `perf-compare.js` paints between frames and reports the mean, p95 and slow frames.
- **1.56:**
  - **Rider texture:** now 1024 px (222 KB instead of 658 KB). `tools/replace-glb-image.py` swaps an image inside a `.glb`, and `web-build.js` fails if any `dist/models` image is over 256 KB.
  - **Guard's ticket:** on the four guarded courses, after the chase he walks over (`walk`), whistles (`whistle`, "TWEET!") and tosses a CITATION slip onto the rider (`write`, "CITED!"). The report gets a SECURITY row with a $0 fine. Its test is `tools/tests/guard-ticket.js`.
  - **Guard rules:** the guard never walks down steps or off a ledge; if the straight walk isn't flat he steps in from just out of view. On portrait phones he stands behind the rider so his pop-ups clear the HUD.
- **1.57:** Crash Circuit (three-stop Arcade tours with stacked boosts, `src/59m-circuit.js`), refreshed Civic Center, Freight Yard and Drainpipe, replay event jumps and frame steps.
- **2.2.2** adds right stick camera controls. Test both sticks together and pause a replay to inspect the impact.
- **2.2.1** uses the rider’s actor for every launch call and nonverbal effort. Check recorded voices and silent written jokes.
- **2.2.0** updates the Arcade report and launch voices. Run `tools/tests/intake.js`.
- **2.1.1** adds injury jokes and moves some recorded reactions earlier. Check a quick skip and a long landing in `tools/tests/rider-dialogue.js` and the web build.
- **2.1** unifies All modes. Run `node tools/tests/all-modes.js` and check cancel, launch and controller behavior on each tab.
- **2.0** adds Stunt Company, Crash & Rescue, Party Play and eight venues. Test season resumes, party handoffs, the rescue planner and compatibility with older Overdrive checkpoints.
- **1.90** adds eight venues, Double Take, Emergency Dispatch, expanded Overdrive, seven Freestyle moves, the Hall of Shame, weekly recaps and challenges. See [release notes](HANDOFF-2.0.md).
- **1.81** adds rescue streaks and shields, simplifies setup and fixes landing grading. See [release notes](HANDOFF-1.81.md).
- **1.80** adds the ten-stage survival tour, post-impact rolls and a tenth venue. See [release notes](HANDOFF-1.80.md).
- **1.71** includes the 1.70.1 changes, the ninth course, pass-and-play, Crash Crown, Skill Runs, Stunt School, 260 written lines and graphics fixes. Read [the 1.71 notes](HANDOFF-1.71.md) for the new assets and release checks.
- **1.70.1** (included) clarifies Safety controls, goals, framing and results. See [the release notes](HANDOFF-1.70.1.md).
- **1.70** (published) adds Critical Condition in Safety, Stunt Circuit, a persistent Stunt Book, loaded bails, poses, recovery and rebounds. See [the release notes](HANDOFF-1.70.md) and the two new `risk-` tests.
- **1.60:**
  - **Terminal Velocity:** a five-stop Circuit tour with perk drafts and route choices (`src/59l-terminal.js`), ending at the new **Airport Baggage Claim** (`src/26-airport.js`, course id `airport`).
  - **Breakables:** `src/38-destruction.js` breaks benches, cartons, luggage, gates and displays from contact impulses, dents the cart's look, and replays both from recorded time.
  - **Crash Director:** `src/57a-director.js` cuts a short reel from the recorded replay (the Crash reel button, or V).
  - **Glass** is now built per venue with `createGlass()`; the mall keeps `Glass`, the airport has `Airport.glass`.
  - Refreshed Parkade, Car Wash and Mercy General art (`src/22b-`, `23b-`, `24b-*-art.js`).

## 9. Open ideas

These are not yet agreed with the owner; propose before building.

- **Security camera on phones.** The guard-chase camera is off at the Performance setting, so phone players never see the chases. Try a cheaper feed (smaller, updated less often) and keep it only if it stays within +10%.
- **FXAA cost on a real phone.** Measure it only if phones run hot or slow.
- **Known flake:** `set-dressing.js` can lose its saved layout on an instant reload when four tests run at once. It passes alone and with 3 jobs. A sturdier reload check would help.
- **Not checked on a real phone yet** (the owner's job): the airport (frame pacing, the glass wall, the Crash reel and clip export), Parkade frame pacing, the mall glass break, the PA captions, and a guarded run through to the ticket and the SECURITY row.

## 10. Handing work back

- **Base** — name the integrated 2.2.2 build and any newer work included.
- **Delivery:** send either a git bundle of your branch, or a zip of the full tree plus a `handoff/` folder.
- **Include:**
  - a `HANDOFF-1.xx.md` written to the rules above;
  - the rebuilt `index.html` and `dist/`;
  - `summary.txt` from a full suite run;
  - the screenshots you checked (desktop and iPhone 13), in a `handoff/` folder;
  - speed figures from `perf-compare.js` against the previous build if your change could affect frame time.
- **Be plain about gaps:** if you couldn't run something (the full suite, a real phone), say so plainly rather than implying it passed.
