# Fracture Fest 1.51 | Final Sale Mall

1.51 adds a seventh course, **Final Sale Mall**, and the game's first breakable glass. It plays in every mode the other courses do: Crash Arcade, Safety Trials (as stage 6), the Daily Shift, ghosts and records, Career, Set Dressing, Called Shot and the crowd. The design is `docs/superpowers/specs/2026-12-11-mall-atrium-design.md` and the plan `docs/superpowers/plans/2026-12-11-final-sale-mall.md`. Nothing on the other six courses changes how it looks or plays, and the mall itself runs within 10% of the Skyline Parkade's frame time on the phone setting (see Checks).

## What the player gets

### The course

- **A two-storey atrium.** The run starts on the upper floor, rides a down-escalator and flies off the mezzanine edge. The moving steps add speed: a cart leaves the lip at about 13.2 m/s with the belt and 11.6 m/s without it. Every ride (cart, wheelchair, wagon, chair, gurney) reaches the lip at 12.6 to 14 m/s.
- **Three landings by distance.** A run with no bail comes down on the tile at the escalator foot (z 3.4 to 5.5). A short huck lands in the **fountain**: soft water, a splash, coins and a centre jet. A long one lands in the **food court**, where five tables, ten chairs and the pretzel kiosk scatter. The longest flights reach the big **shop window** at the far end, with mannequins behind it.
- **Balconies and a crowd.** Shoppers line the floor beside the run and the balcony rails above it (41 spectators in the check run: 18 on the floor and 23 on the balconies), plus the Meshy front-row fans. Nobody stands in the run or on a planter.
- **Shops light up at dusk.** The shop interiors follow the clock like Civic Center's windows (0.22 at midday, 0.62 at dusk). The course's own time of day is midday.

### Breakable glass

- 14 reachable panes: the escalator's glass sides, the kiosk's sneeze guard and the shop window. A pane breaks when the cart or a rider part meets it at 4 m/s or more. A soft bump does not break it. On a break the body keeps 82% of its speed, so it goes through instead of bouncing off.
- A break throws a spray of shards that stay on the floor. The first three panes broken in a run also drop up to five physics chunks each, from a pool of 15 bodies, so a big smash costs little. Retry puts every pane back, and the replay shows the same smash, including while scrubbing.
- **SMASH** pays 450 per pane and 1,500 for the shop window, times your combo and hype, in Arcade only. A rider part that goes through bare takes a light cut in every mode (an impact at 0.45 × its approach speed).
- Balcony glass is scenery and does not break.

### Every mode

- **Challenges:** Make a Wish (land in the fountain), Window Shopping (smash the shop window), Clean-up on Aisle 5 (break three panes).
- **Stunt contracts:** Clearance Sale (smash a pane and land a trick), Coin Toss (land a flip in the fountain), Food Fight (hit food court props four times and flail).
- **Safety Trials stage 6.** It is unlocked by a medal at the Car Wash. The crash mat floats in the fountain, left or right of the jet. The fountain sits close to the edge, so this stage wants a soft launch (the meter's green band sits near the start), and the tip says so. The water is firm in Safety, and the medic waits at the basin rim.
- **Daily Shift.** The mall joins the rotation on 2026-12-12, so no past or current shift changes. Its target base is 45,000. Its fixed set comes from the date, like the other courses.
- **Career.** Chapter 4 *Hall of Pain* gains three contracts before Chief of Medicine:
  - **Final Sale** (score 15,000 / 35,000 / 65,000);
  - **Wishing Well** (Safety medals in the fountain);
  - **Shopfitter** (one pane, three panes, then the window plus three panes).

  The season now has 30 contracts.
- **Set Dressing.** There are three slots: the escalator foot (0, 4.6), the tile floor between the fountain and the tables (0, 15.7), and the food court (-1.8, 19.4).
- **Called Shot:** tailbone and knees are long shots on the mall (probe counts per 10 landings: feet 3, hands 5, tailbone 1, knees 1).

## How it is built

- `src/25-mall.js` (new) builds the course: the escalator belt, the fountain (soft, firm in Safety), the food court props, the kiosk, the shops, the balconies and the roof. It also has the `COURSES.mall` descriptor with hooks and the Safety reach table `MALL_REACH`.
  - The floor tile and the clear roof and rail glass use `MeshStandardMaterial`. That gives the same shading as physical glass at the default index of refraction, and no clearcoat pass over the floor.
- `src/25a-glass.js` (new): `Glass.pane`, a pre-step break test from approach speed, a pooled chunk set, an analytic spray (a function of time since the break, so the replay reads `Replay.sim`), and SMASH scoring.
- `src/59d-crowd.js`: optional per-course `crowdRows` and `crowdRise` (the balconies). The other six courses keep their defaults.
- `src/56-safety.js`, `src/56d-safety-mat.js`, `src/56e-medic.js`: stage 6, a two-lane mat (`lanes`), and the medic's spot on the rim.
- `src/55b-daily.js`: `JOINED` dates keep a new course out of earlier shifts. `BASE_TARGET.mall` is 45,000.
- `src/55a-contracts.js`, `src/55-missions.js`, `src/55d-career.js`, `src/59f-called.js`, `src/59g-dressing.js`: the mall's contracts, challenges, Career entries, odds and slots.
- `src/50-injury.js`: `RUN.glass`. `src/57-replay.js`: `Replay.sim`. `src/11-lighting.js`, `src/19-backdrop.js` and `src/59j-ambient.js`: the mall's clock, skyline and motes.
- `tools/tests/mall.js` (new) has sections course, rides, glass, content and look. `look.js`, `menus.js` and `regress.js` include the mall: 28 regress cases, and a Car Wash Bronze in the setup so the Safety mall case is unlocked.

## Decisions made while building

- The escalator top is at 5.2 m, not the spec's ≈6.5 m. At 6.5 m the lip speed broke the 14 m/s ride check and flights overshot the hall. The layout was compressed to match: fountain at z 11, food court at z 15.5 to 24, window at z 27.
- The belt is a constant along-slope push (1.2 m/s², capped at 15 m/s) while a ride is on it.
- Safety stage 6 keeps the fountain where the Arcade layout needs it. The mat cannot move inside the basin: with two lanes beside the jet, every corner has to stay within 3.3 m of the centre. So this stage's green band sits at the low end of the meter: a gentle launch, unlike the others.
- Daily and Career numbers come from a landing probe: perfect-bail medians of 60,329 on the mall against 20,232 on the Car Wash. The probe ran three trials, five launches per course each, at charge 0.9.
- A floor tile at roughness 0.4 was tried for speed and rejected: its larger sun glare washed out the escalator foot. The final tile keeps 1.50's base roughness and drops only the faint clearcoat.

## Checks

| Check | Result |
|---|---|
| `mall.js course` | course loads from the title; start on the upper floor (y 5.2) |
| `mall.js rides` | belt 13.21 m/s vs 11.63 off; five rides reach the lip at 12.6–13.95 m/s |
| `mall.js glass` | 14 panes; a hard hit breaks a pane and a soft one does not; at most three panes get chunks; Retry and a course change restore every pane; the replay shows the smash (57 shards) |
| `mall.js content` | SMASH 450 / 1,500 with chain and hype; challenges and contracts pass and fail on built records; Daily from 2026-12-12 with a set, none before; Safety stage 6 unlock chain; four mats inside the basin on both sides of the jet; Career entries; Called Shot odds; ghost after a run |
| `mall.js look` | 41 spectators (18 floor, 23 balcony), none in the run or on planters; 5 fans; 3 shop materials 0.22 → 0.62; 61 contact patches |
| `look.js` | mall 55/55 shaded; 84 bevelled pieces, 121,792 triangles against 119,104 without bevels (+2.3%; both counts include the hidden Set Dressing props, as on the other courses) |
| `menus.js` | title fits 610/610 px at 1280×720 with six course buttons; iPhone 13 Crash now at 591/664 |
| `regress.js` | 28 cases, including the mall in Arcade and Safety on the cart and the wheelchair |
| `set-dressing.js`, `safety-targets.js`, `called-shot.js`, `careertest.js`, `daily-drill.js` | pass |

**Speed.** iPhone 13 emulation, performance setting, during a crash at 0.9 charge, five interleaved rounds per course on the release build. The software renderer's frame times move ±20% between rounds, so round 0 (cold) is dropped and the rest are averaged.

| | Skyline Parkade | Final Sale Mall | Budget |
|---|---|---|---|
| Draw calls | 337 | 350 (+3.9%) | +10% |
| Triangles (mean) | 168,235 | 159,626 (−5.1%) | +20% |
| Frame ms, warm rounds (mean) | 9.53 | 8.15 | +10% (relaxed from +5% during the build) |

The first mall build ran 8–25% over the Parkade in frame time, despite fewer draws and triangles. Its tile floor and clear glass used `MeshPhysicalMaterial`, with a clearcoat pass over a floor that fills most of a phone screen. Moving those to `MeshStandardMaterial` gave the result above. The glass looks the same, and the floor loses only a faint 0.18 clearcoat (compared side by side at the aim screen).

**Other courses unchanged.** Civic Center on 1.51 against 1.50 in the same run: 270 vs 268 draw calls, 309,459 vs 312,604 triangles, 10.3 vs 11.8 ms. Draw-call totals differ between probe runs by when the Meshy fans finish loading, so each comparison is made within one run.

**Full suite.** The first run of the 50 tests failed one: `look.js bevels` read 121,792 mall triangles against a 40,082 baseline. That baseline was recorded before the mall had Set Dressing slots, and the check counts hidden props, as it does on every course. The mall's baseline was re-recorded the way the others were: the current build with `Look.box` as plain boxes, under `FF_RECORD`. It now reads 119,104. In the same recording the other six courses matched their committed baselines exactly, and the colliders are unchanged. The ×1.2 bound is unchanged. The whole suite was then run again on the final build: 50 tests, 0 failed.

`safety-targets.js` now also checks the mall: a launch in the middle of the green band (charge 0–0.12) lands on the mat in both lanes. It passed on its first run; it adds coverage, not a fix.

**Screens looked at.** Desktop 1280×720 and iPhone 13: the title with the mall picked, the aim screen with the Set Dressing panel, the descent, an escalator-glass SMASH, the approach to the fountain, a landing, and dusk.

## Published

Published to the public artifact (https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7) as version `1797005618-192c`, over 1.50's `1796971158-60c0`. Only `game.js` (sha256 `86eb3f07…`) and `index.html` (`aa97a8f2…`) changed; both hashes were checked against the served files after publishing. Models, sounds and `rapier.wasm` are unchanged.
