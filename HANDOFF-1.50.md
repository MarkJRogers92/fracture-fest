# Fracture Fest 1.50 | The 1.49 reviews, merged

1.50 takes three independent reviews of 1.49 and fixes what they found in the new look and the lighter menus. Every finding below was reproduced first, either from the reviewers' screenshots or with a failing check, and each fix has a check that failed before it and passes now. Nothing in 1.50 makes a screen look worse or run slower (see Checks).

The reviews: two written findings (`REVIEW-1.49-findings.md`, called **A** and **C** here; C is the one inside `Fracture-Fest-1.49-review-and-screenshots.zip`) and a screenshot tour of desktop and iPhone at both quality settings (**S**). The review handoff they worked from is `REVIEW-1.49.md`.

## What the player gets

### The look

- **Ground shadows are soft** (C). The contact patch texture was drawn white-on-white, so three.js read it as a hard disc. Patches now fade from the middle to the edge.
- **Shadows sit on slopes and under parked carts** (C). A patch now tilts to match the ground under it, so it no longer cuts into ramps. The Mercy Ramp platform reports its real height, so the parked laundry cart's patch shows (it was hidden under the deck).
- **Shadows follow a replay** (C). Watching a replay now moves the patches with the cart and rider, and shows the rider's own patch only once they leave the cart. Before, the patches stayed where the run had ended.
- **Spectators stand on the ground** (C, S). Spectators could be placed on a tree crown. Placement now skips foliage, and each spectator has a small ground patch under their feet (A's M-10 asked for the same on the crowd). The patch cap went from 96 to 160 so the crowd cannot crowd out the rider's own patches.
- **Leaves read as leaves and keep off the lens** (C, A M-8). The drifting particles are leaf-shaped (a pointed leaf with a stem; dust motes stay round) and a little smaller. A leaf closer than 1.2 m to the camera is not drawn, it shrinks out between 2.8 m and 1.2 m, and each new leaf grows in over half a second instead of popping in.
- **Reduced motion is truly still** (A M-6, C). With Reduce motion on, the particles are written to the GPU only when the camera moves, not every frame.
- **The car wash sign fits** (S, C). The marquee read "UDS CITY CAR WAS". Every car wash board now fits its lettering to 92% of its width.
- **Every ride is shaded** (C). The wheelchair, wagon, office chair and gurney frames now darken toward their wheels, as the cart already did.
- **Outfits catch the rim light** (C). Hats, back items and showpieces get the rider's sun-coloured edge (glass and fluid stay as they are).
- **X-ray reads flat** (C). The rim light turns off during x-ray and comes back after.
- **Lit windows at dusk** (C). Civic Center's own buildings stayed at daytime brightness at dusk, because they drew a shaded copy of the facade material that the clock never reached. The copies now follow the clock (0.22 at midday, 0.62 at dusk).

### The menus

- **Challenge chips explain themselves** (C). On the report, each challenge chip is a button. A tap, a click or keyboard focus shows what it asks for ("Trauma Ward: Finish with 20,000 points.") on a line under the chips; a second tap hides it.
- **Locked rides keep their names** (A I-1). A locked ride shows the lock, its name and its star cost ("Wagon ★4"). The office chair shows "Chair" while locked. The title still fits a 1280×720 desktop without scrolling.
- **The Daily row names today's set piece** (C), on a small line under the course and mutators.
- **Escape in the Daily details folds them only** (C). It no longer opens Settings or closes an open Challenges list, and focus returns to the details button.
- **Shoulder buttons change the contract only while Challenges is open** (C). Before, a controller shoulder press on the title could change the next run's contract without the player seeing it.
- **No achievement pop-up over the phone report** (C, S). On a phone the report's rank card already says "Achievement · First Admission", so the pop-up that covered the report's header no longer shows there. Desktop keeps the pop-up.
- **Wardrobe lines show on hover too** (A M-7), still one at a time.

## Engine and test fixes

- **Baking is idempotent** (A M-2). `Look.bake` marks a geometry it has baked and skips it the second time, so a geometry shared by two pieces is darkened once.
- **Surface variation keys** (C). `macroVar`'s program key now includes every number its shader uses, so two settings that differ only in the fourth decimal can no longer share a compiled program.
- **The rounded-edges triangle check repeats exactly** (S, which saw skatepark at 79,718 triangles against a 53,086 baseline). Two things moved the count between runs: the spectators' skinned bodies load about 9 seconds after a course, and the plaza's trees are scattered with `Math.random`. The check now counts built course geometry only (no skinned characters) on a page with a seeded `Math.random`. The pre-bevel baseline (`tools/tests/look-before.json`) was re-recorded the same way from the commit before the bevels (identical across two recordings). The new baseline is lower than the old one, so the +20% bound is tighter than before.
- **`look.js` and `menus.js` honour `FF_CHROMIUM_PATH`** (A M-4), like the other browser tests.

## Not taken, and why

- **Hold the camera on the rider through the start of the bail** (C, improvement 5). The crash camera has been tuned over many releases (Parkade bus, pillars, the ambulance). Changing its timing is a feel change that needs its own playtest, not a review merge.
- **Turn FXAA off on phones until a real iPhone is measured** (A I-2). No real phone is available here; on the software renderer FXAA cost nothing measurable, and turning it off brings back the jagged edges 1.49 removed. It stays on. A real-device measurement remains open.
- **Lighter Parkade concrete, car wash chevrons, HUD backing tweaks** (S). Matters of taste with no defect behind them; each would change a look players already have.
- **Static tree canopy shadows** (S). Optional, and it costs shadow-map time on the high setting; left for a later look pass.
- **A shader-hook invariant test and the see-through prop clones** (A M-1, M-9). Both are latent: nothing is wrong today. The x-ray, facade and rim fixes above each have their own check.
- **The phone title above Crash now** (C). Crash now and the course choice fit the first screen; the Daily row and Challenges are one short scroll below, as in 1.49. Fitting them all would mean shrinking the course buttons below a comfortable tap size.
- **Report word metric** (A M-5). The report check counts the words between the totals and the diagnoses (the note, rank card, challenges and contract), not the whole report. That is what it always measured; it is named that way here.

## How it is built

- `src/12-look.js`: contact patches take a `floor` option and tilt to the ground's slope (recomputed only after an entry moves 2 cm); `MAX_CONTACTS` 160; the patch texture is white-to-black; `bake` skips a baked geometry; shaded copies of facade materials register with `Lighting`; `Look.xray` zeroes the rim tint.
- `src/11-lighting.js`: `Lighting.registered(m)`.
- `src/20-level.js`: `macroVar` key covers `scl * 4`.
- `src/24-ramp.js`: `rampGroundAt` reports the platform deck.
- `src/36-vehicles.js`: every ride's frame goes through `Look.shadeGroup`; the office chair has a short name.
- `src/57-replay.js`, `src/60-game.js`: replay samples carry whether the rider is in the cart; `Look.update` runs during replay; the rider patch reads the replay's state.
- `src/59d-crowd.js`: placement skips foliage; one ground patch per spectator.
- `src/59i-outfits.js`: `rimItem` on built items, refits and showpieces.
- `src/59j-ambient.js`: leaf and mote masks, near-camera fade, grow-in, still-camera skip under Reduce motion.
- `src/23-carwash.js`: board lettering fits its width.
- `src/55-missions.js`: report chips are buttons with a shared detail line.
- `src/55b-daily.js`: set piece in the closed row; Escape folds the details.
- `src/58e-toast.js` is unchanged; `recordRun` in `src/60-game.js` skips the pop-up under 560 px.
- `src/54-gear.js`: hover shows a Wardrobe line.

## Checks

Every new check below was run against a build without its fix and failed, then passed with the fix in place.

| Check | Without the fix | With it |
|---|---|---|
| `look.js shading`: ride frames shaded | wheelchair 0/3 | 3/3, 6/6, 13/13, 13/13 (wheelchair, wagon, chair, gurney) |
| `look.js shading`: baking twice | darkened twice | identical second bake |
| `look.js shading`: `macroVar` key matches its shader | 0.12001 and 0.12004 shared a key with different source | distinct keys |
| `look.js shading`: Civic Center windows at dusk | 0.22 → 0.22 | 0.22 → 0.62 (4 facade copies) |
| `look.js rim`: rim light in x-ray | 2.061 | 0, and above 0.5 again after |
| `look.js rim`: worn items rimmed | un-rimmed opaque items under `outfit-*` | none (43 rimmed) |
| `look.js shadows`, `replay`, `contact`, `ambient` | hard disc / stale replay patches / leaves on the lens | pass |
| `menus.js title`: locked ride name | missing | "Wagon ★4" |
| `menus.js title`: Daily set piece | missing | "Today's set · …" |
| `menus.js title`: Escape in Daily details | closed Challenges, opened Settings | details fold, focus on the toggle |
| `menus.js title`: shoulder while Challenges is closed | changed the contract | unchanged |
| `menus.js shop`: hover line | missing | cone line shown |
| `menus.js report`: chips | not buttons | buttons, detail shown and hidden |
| `menus.js report`: iPhone 13 report | pop-up over the header | no pop-up, achievement in the rank card |

The `look.js signs` check (car wash lettering fits) could not be shown failing on 1.49: the fit measurement it reads is new code. The reviewers' screenshot ("UDS CITY CAR WAS") is the before.

**Rounded edges, repeatable.** `look.js bevels` run twice gave identical counts. Triangles against the re-recorded pre-bevel baseline: loading dock 151,974 (142,662), skatepark 54,718 (53,086), garage 132,703 (130,495), car wash 49,618 (46,706), ramp 34,590 (33,950), plaza 223,536 (219,492). All inside +20%.

**Title fit.** 95 words on the title (1.48: 203); the 1280×720 column is 610 of 610 px, no scroll; on iPhone 13 Crash now sits at 591 of 664 px.

**Full suite.** The first run of the 49 tests failed one: `set-dressing.js` expected the Daily row to read "Today's set · 1 wet floor · …" and the new row had dropped the "Today's set · " label. The label was restored (the test was not changed), and `set-dressing.js` and `menus.js title` pass on the final build. The whole suite was then run again on the final build: 49 tests, 0 failed.

**Speed.** iPhone 13 emulation, performance setting, Meshy rider, crash on Civic Center, four outfits, two rounds per build (software renderer, so frame times are noisy; round 0 is the cold start).

| | 1.49 | 1.50 | Budget |
|---|---|---|---|
| Draw calls | 206 | 206–207 (+0.5%) | +10% |
| Triangles (mean) | 274,985 | 276,097 (+0.4%) | +20% |
| Frame ms, warm round (mean) | 4.4 | 4.0 | +5% |

**Screens looked at.** Desktop 1280×720 and iPhone 13: dusk plaza with lit windows, the shaded wheelchair, the title on both, the phone report with a chip's detail line and no pop-up.

## Published

Published to the public artifact (https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7) as version `1796971158-60c0`, over 1.49's `1796958231-5741`. Only `game.js` (sha256 `a17f81b9…`) and `index.html` (`f3cb5256…`) changed; both hashes were checked against the served files after publishing. Models, sounds and `rapier.wasm` are unchanged.
