# Fracture Fest · Project guide

**Current build** · [2.11.0](HANDOFF-2.11.0.md) on `gpt/2.11.0` · [Player guide](README.md) · [Play](https://fracture-fest.markjrogers92.chatgpt.site)

### Build and check

Use Node 24 and run these from the repository root.

```sh
npm ci
npm ci --prefix tools/tests
npm run build
sha256sum -c WEB-SHA256.txt
node --test tools/tests/*.test.mjs
npx --prefix tools/tests playwright install chromium
node tools/tests/perfect-crash.js
node tools/tests/scooter.js
node tools/tests/fair.js
node tools/tests/spills.js
node tools/tests/acting.js
node tools/tests/polish.js
node tools/tests/setup-library.js
node tools/tests/save-transfer.js
```

Run `bash tools/run-tests.sh` for the full browser suite. `FF_CHROMIUM_PATH` can point to an existing Chromium installation. GitHub splits the browser suite across 13 jobs.

### What ships

Edit source under `src/`. The builder reads top-level JavaScript files in filename order, bundles them, and combines the HTML and styles. It produces a self-contained offline `index.html` of about 33 MiB and a separate web `dist/` with 493 files. The web build includes nine WebP portraits, 53 sound effects and 392 voice files. Keep every subdirectory.

After an intentional rebuild, regenerate the manifest with `find dist -type f | LC_ALL=C sort | xargs shasum -a 256 > WEB-SHA256.txt` and verify it. Commit the web output with the matching source when authorized. Update the existing site in place only with the owner's publishing approval. The URL matters for browser saves.

### Current code map

- `src/00-head.html`, `src/roster.css`, `src/polish.css`, `src/setups.css` and `src/perfect.css` contain the interface and styles.
- `src/10-core.js`, `src/14-warm.js` and `src/50b-sfx.js` handle assets, shader warm-up and sampled sound.
- `src/59z-retake.js` handles practice and matched starts. `src/59r15-mastery.js` tracks rider goals.
- `src/57b-ghost.js` and `src/58d-save.js` handle ghost playback and portable saves.
- `src/59g-dressing.js`, `src/37-mutators.js` and `src/59z-bindings.js` handle setups, rules and keyboard actions.
- `src/60-game.js` ties together the run, controls, HUD and title. `src/55d-career.js` and `src/56-safety.js` own their respective goals.

Previous release notes keep their existing links. The detailed 2.3.1 notes below are historical.

<details>
<summary>Archived 2.3.1 architecture and development notes</summary>

## 1. Where things stand

| | |
|---|---|
| Archived version | **2.3.1** · See [release notes](HANDOFF-2.3.1.md). |
| Development base | `claude/brave-babbage-ivkq4f` through `0a82809` (1.71.1), the 1.80 package and 1.81 and Bad Decisions 1.90 at `7655540`, then 2.0 at `7491a92` and 2.1 at `969e736`, 2.1.1 at `729c4dd`, 2.2.0 at `0a52aff` and 2.2.1 at `d280882`, followed by 2.2.2 at `3a18304` and 2.3.0 at `3bba669`. Preserve later work. |
| Last publication before this build | **2.3.0**, ChatGPT Sites version 10. |
| Public link | https://fracture-fest.markjrogers92.chatgpt.site |
| Contributor role | Development and testing only. The owner controls publishing. This supersedes instructions in older handoffs. |
| Tests | See the [2.3.1 verification notes](HANDOFF-2.3.1.md#verification) for coverage and remaining checks. |
| Audio | 195 written injury lines with [a recording script](tools/audio/rider-lines.json). 260 recorded report lines from 1.71.1. Kit and June now have 1,200 written combinations. The 32 additions in 1.80 have a [pickup script](tools/audio/overdrive-lines.json). No new paid generation. |

## 2. The game

See [the camera notes](HANDOFF-2.3.md) for the controller update. **Start with [Rider dialogue](HANDOFF-2.1.1.md)** for the new joke pools and sound settings. See **[All Modes](HANDOFF-2.1.md)** for navigation, input and small screens. See **[The Big Break](HANDOFF-2.0.md)** for the new rescue, stunt, venue, challenge, Overdrive and TV systems, their source files and the test map. See [the 1.81 notes](HANDOFF-1.81.md) for the menu, Safety rules and development checks. [1.80](HANDOFF-1.80.md) covers the survival tour, Bulk Barn, post-impact controls, crash effects and FF TV. [1.71.1](HANDOFF-1.71.1.md) records the final Claude release, including the Gutterball recording.

Fracture Fest is a slapstick physics game in the browser (three.js and Rapier). A rider sits in a ride at the top of a course. The player charges a launch, rolls down, bails at the lip and ragdolls into scenery. A hospital-style ER report then scores the damage, with X-ray bone breaks, a crowd and a complaining rider. The tone is cartoon, and the graphic impact effects have a milder setting. It targets desktop Chrome first, with touch controls and a standard gamepad on every screen. The longer-term aim is a paid release, probably on Steam.

**Modes**
- **New in 1.71** — [player guide](README.md). Gutterball Lanes, local Lane Party, Crash Crown, Stunt School, rebound coaching, Skill Runs, Domino chains, report comedy and Stable graphics.
- **Crash Arcade:** score damage. It has:
  - Stunt Circuit, a five-stop trick tour with its own score, perk deck and record. Four loaded bails, four poses, rebounds and the Stunt Book also work in free Arcade.
  - bail timing and air tricks (flips, rolls, spins, doubles);
  - a combo up to 8× and crowd hype up to ×1.4;
  - bone fatigue: the same bone pays less each time;
  - per-course challenges and stunt contracts;
  - three fixed Crash Circuit tours and Terminal Velocity, a five-stop branching tour with four perk drafts and an airport finale;
  - cart dents and breakable benches, cartons, displays, luggage and gates;
  - Crash Director, an automatic reel with edited impact timing and camera positions;
  - Called Shot: the ER asks you to land on a body part;
  - mutators (Moon Day, Rocket Cart, Bouncy Castle, Glass Bones, Big Head, Bullet Time) and Set Dressing props.
- **Safety Trials:** roll the vehicle with a push. Cross the lane target or land the rider on the mat, with low damage and no severe injury. It has landing judges, Bronze/Silver/Gold medals, Gear Shop credits, and stages that unlock in order.
  - **Critical Condition** uses branching routes, medical drafts and HP carried into an airport evacuation. The player can send the cart, save the rider and earn Zero Copay.
  - **Iron Patient:** survive Safety stages on one health bar, against a rising crosswind.
  - **Daily Drill:** a daily Safety challenge, with a weekly board.
- **Daily Shift:** the same Arcade course, mutators, set piece and target for everyone that day. It has streaks, a weekly board, and a friends board that works by shared codes, because the artifact host has no server.
- **Career:** contracts in chapters, earning stars.
- **Tutorial:** in two parts. **Rider Rank:** XP fed by every mode. **Rider Wardrobe:** outfits, including two Meshy showpieces. **Medical File:** lifetime stats and 16 achievements. **Save transfer:** export and import a save.

**Courses** (`activeCourse.id`, source file):

| Course | id | File |
|---|---|---|
| Civic Center Steps | `plaza` | `src/20-level.js` |
| Freight Yard | `loading-dock` | `src/20-level.js` |
| Drainpipe Skatepark | `skatepark` | `src/21-skatepark.js` |
| Skyline Parkade | `garage` | `src/22-garage.js` |
| Suds City Car Wash | `carwash` | `src/23-carwash.js` |
| Mercy General Ramp (wheelchair only) | `ramp` | `src/24-ramp.js` |
| Final Sale Mall (1.51) | `mall` | `src/25-mall.js`, `src/25a-glass.js` |
| Airport Baggage Claim (Arcade) | `airport` | `src/26-airport.js` |
| Gutterball Lanes (Arcade) | `bowling` | `src/27-bowling.js` |

A course descriptor is an entry in `COURSES`. It holds `id`, `name`, `start`, `lip`, `build`, `groundAt`, and optionally `step`, `update`, `reset`, `onHit`, `ride`, `bed` (the background loop, 1.53) and `enter` (called on arriving, 1.53).

**Rides:** shopping cart, wheelchair, and three that Arcade stars unlock: kids' wagon (★4), office chair (★8) and hospital gurney (★12). Each of the three unlocked rides has its own roll sound, crash sound and stunt contract.

**Characters (Meshy GLBs):**
- the Shaggy rider and The Patient (riders);
- the medic (jogs over after a crash, gurney carry-off after a knockout);
- the security guard (Steps, Freight Yard, Parkade and, since 1.52, the mall, where he chases down the escalator; since 1.56 he walks over after the crash and tickets the rider, and the report gets a SECURITY row);
- the Car Wash attendant;
- five front-row fans;
- two Wardrobe showpieces (crown and rocket pack).

## 3. Code map

`src/` files are concatenated in name order into one script by `tools/build.mjs`.

| File | What |
|---|---|
| `00-head.html` | Page, CSS, HUD markup, boot/splash. Version is in `<meta name="application-version">`. |
| `10-core.js` | Shared helpers, seeded randomness (`balanceSeed`), renderer setup |
| `11-lighting.js`, `12-look.js`, `19-backdrop.js` | Time of day; baked shading, bevels and contact shadows for code-built geometry; horizon backdrop |
| `19z-plaza.js` … `26-airport.js` | Courses (see above); `selectCourse` and the course cache are in `20-level.js` |
| `30-rider.js`, `35-meshy-rider.js`, `36-vehicles.js`, `37-mutators.js` | Rider rig and classic model, Meshy skin, rides, mutators |
| `38-destruction.js` | Contact impulses, body disabling, cart deformation and time-based fragment poses |
| `40-physics.js` | Rapier world and bodies |
| `50-injury.js` | Injuries, damage, and the synthesized audio (`AU`) |
| `50b-sfx.js` | Recorded sounds (`SFX`): `play`, voice lines with captions, `rideRoll`, course `bed`, mall `announce` |
| `54-gear.js`, `54b-wardrobe.js` | Safety gear and the Gear Shop; Wardrobe data |
| `55-missions.js` … `55f-stats.js` | Challenges, stunt contracts, Daily Shift, friends board, unlocks, Career, Rider Rank, Medical File stats |
| `56-safety.js` … `56i-attendant.js` | Safety Trials, Safety air skills, Iron Patient, crash mat, medic, Daily Drill, wind, guard, attendant |
| `57-replay.js`, `57a-director.js`, `57b-ghost.js` | Replay (event jumps, frame step, scrub, best trick, clip and postcard export), ghosts |
| `58-feedback.js` … `58g-dodge.js` | Impact feedback, menu and controller navigation, X-ray scars, save transfer, achievement pop-up, run hints by experience (`Coach`), panels that step aside for the rider (`Dodge`) |
| `59-aerial.js` … `59j-ambient.js` | Air control, tricks, trails, crowd, Meshy fans, tutorial, Called Shot, Set Dressing, camera, outfits, ambient motion |
| `59a-style.js`, `59l-terminal.js`, `59l2-risk.js`, `59m-circuit.js` | Poses, Style, recovery, perks, synergies, tour routes, goals, score, boost choices, completion records and returning to Arcade |
| `60-game.js` | HUD, game loop and state machine (`G.state`: `title`, `aim`, `ragdoll`, `settle`, …), menus, settings, and the `window.FF` test hook |

**Save keys** (localStorage) are all `ff-*-v1` or `-v2`: settings, best, career, circuit, stunts, clock, course-records, daily, dressing, drill, friends, ghost, iron, mutators, paint, rank, ride, safety-gear, safety-judges, safety-records, stats, tutorial, wardrobe. Don't rename them; if a format changes, add a new version and migrate.

## 4. Build

- `npm ci`, then `npm run build` (or `./build.sh`). It writes two things:
  - **`index.html`** (about 19.5 MB): one offline file with everything embedded (models, fonts, Rapier, and the sounds as base64 in `#sfx-data`). It opens straight from disk with no server and makes no network calls.
  - **`dist/`**: the web build that gets published.
    - `index.html` (about 312 KB) and `game.js` (1.9 MB);
    - `rapier.wasm`;
    - `models/*.json` plus a `*-0.jpg` texture per model;
    - `sfx/*.mp3` (52 sounds) and `voice/*.mp3` (260 recorded reads).
    - A `SHIPPED` list tells the page what exists. Characters load only on the courses that use them.
- Sounds come from `assets/sfx/*.mp3` and models from `assets/*.glb`. Adding a file there is enough for the build to pick it up.
- Don't rebuild while tests are running against `index.html`.

## 5. Tests

- Install: `npm ci --prefix tools/tests`. Chromium is preinstalled in the cloud sessions (`require('playwright')` works with `NODE_PATH=$(npm root -g)`).
- One test: `NODE_PATH=$(npm root -g) node tools/tests/<name>.js` (most honour `FF_TEST_HTML` to point at another build).
- Run all test scripts in the background with
  `NODE_PATH=$(npm root -g) FF_TEST_OUT=<dir> FF_TEST_JOBS=3 bash tools/run-tests.sh`. The results are in `<dir>/summary.txt` (`name exit=0`) and per-test logs.
  - `run-tests.sh` runs every `tools/tests/*.js` and `*.test.mjs` except six manual probes: padtest, reactmeasure, reacttest, reportshot, splash, titlecams.
- Page hook for tests, `window.FF` (defined at the end of `src/60-game.js`):
  - **Timing:** `FF.manualFrames = true` then `FF.advance(seconds, fps, render)` steps the game deterministically.
  - **Input:** `FF.key('Space')` / `FF.key('Space', 'keyup')`.
  - **Game state:** `FF.G` (state), `FF.course`, `FF.run`.
  - **Systems:** `FF.Warm` (`pending`), `FF.SFX` (`recent`, `loaded()`, `bedPlaying()`, `announce()`), `FF.Mall`, `FF.Glass`, `FF.Airport`, `FF.Destruction`, `FF.Circuit`, `FF.Guard`, `FF.Replay` and many more.
  - **Audio in a test:** launch Chromium with `--autoplay-policy=no-user-gesture-required`, then `FF.AU.init?.(); FF.SFX.load()` and wait for `FF.SFX.loaded() >= 51`.
  - Add `?nointro` to skip the splash, and `&balanceSeed=<name>` for repeatable physics.
- Rules: **write the failing test first, then the change**; never weaken or skip a test to get green. If a test's intent must change, say why in the test and in the release notes.
- **Performance:** `tools/perf-compare.js OLD.html NEW.html [course ...]` measures frame time mid-crash on an emulated iPhone 13 at the Performance setting, one paint per frame. It prints the mean, p95, median and frames over 33 ms. Drop round 0, average rounds 1–3 and compare **means**; software rendering is about ±20% noisy.
  - Never draw many frames in one go when timing: software rendering stalls without a paint between frames and reads as slow frames the game never has (the 1.54 "slow burst").
  - First-use stalls (a shader built mid-run) are caught by `tools/tests/first-crash-warm.js`. Something new that stays hidden until a crash is warmed by `Warm` (`src/14-warm.js`); a template kept out of the scene needs `Warm.keep(template)`.
  - Latest (1.55 vs 1.54, means): Civic Center Steps 8.0 vs 8.3 ms, Freight Yard 7.9 vs 8.2 ms; p95 13–18 ms; 0–2 of 120 frames over 33 ms.
  - Budget: try to stay within **+10%** of the previous release.
- **Screenshots:** check every visible change at desktop 1280×720 and iPhone 13. Look at them before saying anything about them.

## 6. Assets and paid tools

- **Meshy** (3D models): the `meshy-3d-agent` skills, via the Meshy CLI. The session's proxy injects the key for `api.meshy.ai`.
- **ElevenLabs** (sounds and voices), through the ElevenLabs connector:
  - Sound effects: `creative_generate_in_flow` with node type `sfx`, model `eleven_text_to_sound_v3`, flow `IdNt4s8wnPxLqk7cGaJs`. The real charge is about 8.3 credits a take (the estimate says 25).
  - Speech: `creative_generate_speech`, model `eleven_v4`, flow `jyA2WQDCTVbqv4sVLwDf`. The mall PA voice is "Smooth Announcer" (`0xThYdh5DYteMBIMoqSq`). Cost depends on length: 21–40 credits a line.
  - Generate two takes of each sound. Poll `creative_get_flow_run_status`, download the `content_url`s into a fresh folder, then pick and process with `tools/audio/` (see its README): measure, don't guess.
- **Always quote the cost and get the user's yes before any paid generation.**
- Sounds in the game (51), by prefix:
  - `vo_*`: rider lines;
  - `roll_*`, `hit_*`: ride sounds;
  - `amb_*`, `mall_amb`: course loops;
  - `pa_*`: mall PA;
  - also crowd, impact and air sounds.

## 7. Releasing and publishing

For each release:
1. Bump the version in `src/00-head.html` (meta `application-version`), `package.json` line 3, and `package-lock.json` lines 3 and 9.
2. `README.md`: update the top link `[Version X release notes](HANDOFF-X.md)` and describe any player-facing change. The test list near the end describes each test.
3. `HANDOFF-REVIEW.md`: "… to `HANDOFF-1.xx.md`".
4. Write `HANDOFF-1.xx.md`. Follow the existing ones: what the player gets, how it is built, decisions, checks (speed, suite), cost, published.
5. Build, run the full suite (0 failed), check speed and screenshots.
6. Return a patch or Git bundle, the base commit, verification details and remaining risks. Keep changes to the editable source and regenerated outputs together. Make no live changes.
7. The owner manages releases on the existing ChatGPT Site. Retain its URL for local saves. The deployed content is the complete `dist/` directory. Keep the standalone HTML for offline play. Leave the previous artifact and its access settings alone.

## 8. Standing rules

- Work on a development branch. Push or open a pull request only when the owner requests it.
- No AI model names or identifiers in commits, code or docs. Keep the user's personal details out of everything.
- "Don't make anything look worse": every change should improve visuals or efficiency. Performance may go over budget if needed, but try to keep it within +10%.
- The offline `index.html` must stay one file with no runtime network calls.
- Paid generation (ElevenLabs, Meshy) only after quoting the cost and getting a yes.
- Keep unrelated changes intact and document any work left in progress.

## 9. Open ideas

Prioritize [the current verification gaps](HANDOFF-2.3.md#verification). For 1.80, see [the hardware and release checklist](HANDOFF-1.80.md#release-checklist). The suggestions below date from 1.70.

- **Critical Condition.** Compare the tradeoff between healing and salvage perks on low-gear saves. Check that the gentle airport launch feels fair on a physical phone.
- **Stunt Circuit.** Watch whether players learn to release Flail before posing. Test a full tour with a physical controller and the thumb transition from Load to Bail on smaller screens.

- **Circuit balance.** Compare standard versus double-stakes routes and watch which cards get passed over. Check whether an early Lead Foot makes the glass goal too easy.
- **Airport.** Test a measured launch and a short bail with the other rides before putting the airport in a scheduled event. The existing Daily pool and Safety sequence are unchanged.

- **Tour balance.** Compare clean sweeps on the three routes before changing the scoring. Check whether the player has a reason to pick both boosts in each pair.
- **Phone checks.** Rotate a paused replay at the apex, step through the X-ray, and check a two-boost finale. Recheck the mall glass and PA captions, a Parkade crash and a full guard ticket on hardware.
- **Security camera on phones.** It is off at the Performance setting, so phone players never see the guard chases. Try a cheaper feed (smaller, fewer updates), and keep it only if it stays within +10%.
- **Housekeeping from 1.50:** measure FXAA's cost on a real phone, but only if phones run hot or slow.
- **The user's own phone check of the mall:** Safety stage 6 (the gold band at the very start of the meter: does a gentle tap feel right?) and the first mall Daily Shift.

## 10. Release history

| Version | What |
|---|---|
| 1.2–1.12 | Foundations: three courses, then the Parkade (1.4–1.5), Car Wash, wheelchair ramp, air tricks, ghosts, mutators, Daily Shift, unlocks, Bullet Time, sound overhaul, skybox, hype, voice lines, best-trick replay, sun clock, Safety skills, Iron Patient (1.11), and first impressions plus Career and clip export (1.12). See `HANDOFF-1.3.md` to `HANDOFF-1.12.md`. |
| 1.13–1.18 | The 1.12.1 review fixes: bail warning, held flips, visible landing, Called Shot, readable X-ray, Set Dressing, set-piece combos, postcard |
| 1.19–1.23 | Safety reworked around the crash mat; Meshy fans; medic; Daily Drill; visible wind; The Patient; Windbreaker |
| 1.24–1.26 | Crowd rebuild; security guard and camera; Car Wash attendant; gurney carry-off |
| 1.27–1.34 | Safety clarity (steps, throw clear, one job per key, air skill, judges, Rider Rank), a polish pass, the 1.33 review, Safety targets |
| 1.35–1.36 | The web build for outside visitors; faster first load |
| 1.37–1.39 | Wagon, office chair and gurney with their own sounds and contracts; visual pass |
| 1.40–1.42 | Stability, replay and rendering passes; merge of a parallel line of work |
| 1.43–1.44 | Save transfer, Parkade camera fix, Called Shot odds; Daily Shift friends board |
| 1.45–1.48 | Rider Wardrobe, Medical File and achievements, polish, outfit look and moving outfits |
| 1.49–1.50 | A richer code-built look (baked shading, bevels, contact shadows, rim light) and lighter menus; three reviews merged |
| 1.51 | Final Sale Mall: escalator, breakable glass, fountain, food court |
| 1.52 | The mall cop chases down the escalator; mall sounds (glass, splash, loop, chime) |
| 1.53 | A background loop on every course; mall PA announcements with captions |
| 1.54 | Course Scout (three live views per course), illustrated course buttons, a launch readout, the mall rebuilt, a bloom black-frame fix and replay effects you can scrub. It was an outside review candidate, integrated with two fixes. |
| 1.55 | Warm-up on quiet screens removes the first-crash shader stalls; `perf-compare.js` paints between frames and reports mean, p95 and slow frames |
| 1.56 | Rider texture at 1024 px (222 KB, same look); the guard walks over after the crash, whistles and tickets the rider, with a SECURITY row on the report |
| 1.57 | Crash Circuit (three-stop tours with stacked boosts), refreshed Civic Center, Freight Yard and Drainpipe, replay event jumps, frame steps and framing, input, save, tutorial and wardrobe fixes. An outside candidate, integrated unchanged after review. |
| 1.60 | Terminal Velocity, Airport Baggage Claim, breakable props, Crash Director and refreshed Parkade, Car Wash and Mercy General. An outside candidate, integrated unchanged after review. |
| 1.70 | Risk & Reward. An outside candidate, integrated unchanged after review. Critical Condition, Stunt Circuit, Stunt Book, medical drafts, loaded bails, poses and rebound. [Notes](HANDOFF-1.70.md) |
| 1.70.1 | Safety guidance candidate. Course-specific controls, portrait EXIT framing and medal feedback. [Notes](HANDOFF-1.70.1.md) |
| 2.2.2 | Right stick camera, R3 and replay orbit. [Notes](HANDOFF-2.3.md) |
| 2.2.1 | Consistent rider voice through launch, flight and report. [Notes](HANDOFF-2.2.1.md) |
| 2.2.0 | Streamlined Arcade report, expandable X-ray and 16 launch lines. [Notes](HANDOFF-2.2.md) |
| 2.1.1 | 195 injury jokes, landing dialogue and recent line history. [Notes](HANDOFF-2.1.1.md) |
| 2.1 | All Modes puts the same four groups on all three tabs and preserves your setup on return. [Notes](HANDOFF-2.1.md) |
| 2.0 | The Big Break adds Stunt Company, Crash & Rescue, Party Play, eight more venues, an expanded Overdrive shop and the FF TV Impact Lab. [Notes](HANDOFF-2.0.md) |
| 1.90 | Bad Decisions adds eight venues, Double Take, Emergency Dispatch, Freestyle, After Hours, Hall of Shame, linked challenges and FF TV highlights. [Notes](HANDOFF-1.90.md) |
| 1.81 | Simplified title, rescue streaks, shields, precise retries and landing fixes. [Notes](HANDOFF-1.81.md) |
| 1.80 | Overdrive, Bulk Barn, Aftertouch, FF TV and impact effects. [Notes](HANDOFF-1.80.md) |
| 1.71 | Gutterball Lanes, Lane Party, Crash Crown, stunt mastery, Skill Runs, banter and flicker fixes. [Notes](HANDOFF-1.71.md) |

Designs and plans for the bigger features are in `docs/superpowers/specs/` and `docs/superpowers/plans/`.

</details>
