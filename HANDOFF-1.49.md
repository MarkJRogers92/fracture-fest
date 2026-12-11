# Fracture Fest 1.49 | A richer code-built look, and lighter menus

1.49 makes everything built in code look richer at every quality setting, phones included, without slowing the game. It also takes text off the title screen, the Gear Shop and the report so they scan faster, without hiding prices, locks or progress. Design: `docs/superpowers/specs/2026-12-11-look-and-menus-1.49-design.md`. Plan: `docs/superpowers/plans/2026-12-11-look-and-menus-1.49.md`.

## What was wrong

- **The world looked simple.** The lighting was already strong, but the shapes and surfaces were not: hard-edged boxes, flat single colours, props that did not sit on the ground, and a world that never moved.
- **Phones got the plainest version.** The performance setting (the phone default) has no shadows, no bloom and no anti-aliasing, so nothing grounded the props or the rider there.
- **The menus were dense.** The title screen showed every course's detail line, the full Daily Shift card with its week and friends board, and the full challenges list and stunt contract at once. The Gear Shop printed every item's joke line, and the report stacked a ghost line, a tip line, an achievement line and a three-row challenges list.

## What the player gets

### The look

- **Baked shading.** Every course piece, ride, the procedural rider and the crowd are darker near their base and underneath, and tall pieces shade from base to top. It is baked into the geometry once, so it costs nothing per frame and shows on every device.
- **Rounded edges.** Box props (planters, kerbs, steps, crates, pillars, the car-wash frame and more) have a small bevel that catches the light along each edge. Thin slats and big slabs keep their square edges.
- **Contact shadows.** A soft patch under the rider and ride, the medic, guard and attendant, and loose props such as cones, barrels and boxes. It shrinks and fades as they leave the ground. It is the main grounding on the phone setting and adds contact darkness under real shadows on the others.
- **The rider and ride stand out.** A soft rim light on the rider, rides, characters and outfits, warm or cool to match the course's sun. A thin dark outline on the rider and the ride's chunky painted parts. Both hide in x-ray.
- **Surface detail.** The subtle world-space colour variation already on concrete, pavers, grass and asphalt now also covers painted metal, brick and the plain red, white and black paints. Ride frames stay flat, because the variation would swim across a moving ride.
- **The world moves.** Trees and hedges sway gently, more at the top, and follow the crosswind on Drill and Iron. Forty leaves drift across the view on the plaza, skatepark, car wash and ramp, and dust motes float in the freight yard and the parkade. All of it stops with "Reduce motion and flashes".
- **The phone setting** keeps all of the above, and now runs anti-aliasing (FXAA), which smooths the jagged edges phones showed before. The iPhone 13 measurement kept it within budget (see Checks).

### The menus

- **Icons.** One small drawn icon set (coin, lock, star, check, cross, trophy, info, calendar, flame, five rides and six courses) replaces repeated words. Icons follow the text colour.
- **Title screen.**
  - Course buttons show an icon and the name. The selected course's detail line shows once, under the grid.
  - Ride buttons show the ride's icon and name. A locked ride shows a lock and its star cost.
  - Daily Shift is one row: the day's name, course and mutators, the week as seven dots, a details button and Start. The target, set piece, the week with points and the friends board open from the details button.
  - The course challenges are one chip ("Challenges 2/3"), next to the course best. It opens the list and the stunt contract picker, and Escape closes it.
  - The bottom buttons read "Controls" and "Shop" with the coin and balance. Screen readers still hear "Learn the controls" and "Gear Shop, 240 credits".
  - The title screen shows 85 visible words where 1.48 showed 203. The menu column fits a 1280×720 desktop without scrolling, and on an iPhone 13 everything down to Crash now fits in one screen.
- **Gear Shop and Wardrobe.** Prices show the coin icon, and locked Wardrobe items show the lock with the short way to earn them. In the Wardrobe, each item's joke line shows only on the row you are on or the item you are trying on. Safety Gear keeps every line, because it says what each item protects.
- **Report.** The run tip, the ghost result and "New ghost saved" are one line. The achievement sits inside the rank card. The challenges are three chips: a tick for a clear this run (marked New the first time), a star for an earlier clear, a cross for a miss, and progress such as "4,880 / 20,000". Each chip's full description is in its tooltip and for screen readers. The notes, rank and challenges take 51 words where 1.48 took 74. Score, bill, buttons, diagnoses and the skeleton are unchanged.

## How it is built

- `src/12-look.js`: `Look.bake` / `shadeGroup` / `shaded` (baked vertex colours), `Look.box` (a 44-triangle bevelled box), the instanced contact patches, `Look.rim` and `Look.outline`, and `Look.update` (contact patches follow their owners, the rim takes the sun's colour, contact opacity follows the quality setting).
- `src/20-level.js`: `addStatic()` bakes each course piece; box props go through `Look.box`; `macroVar` now chains earlier shader hooks and sets its own program key.
- `src/59j-ambient.js` (new): `Ambient` sways the leaf and hedge materials and drifts one instanced mesh of 40 leaves or motes inside the camera's view.
- `src/10-core.js`: `PHONE_FXAA` decides the anti-aliasing pass on the performance setting.
- `src/00-head.html`: the SVG icon sprite, the title layout, the `.chip`, `.vh` (screen-reader-only text) and `#course-detail` styles. `src/58b-ui.js`: `icon(name, { label })`.
- `src/55b-daily.js`: the one-row Daily Shift with its details panel. `src/55-missions.js`: `challengeChips()` for the report. `src/54-gear.js`, `src/54b-wardrobe.js`: `.desc` lines and coin/lock prices. `src/60-game.js`: the challenges chip, the detail line, ride icons, the merged report note and the achievement inside the rank card.

## Decisions made while building

- **Depth is baked into the geometry, not drawn as a second pass.** A full-screen outline pass would have doubled draw calls and left phones out, so it was not built.
- **Rides and the rider shade their own materials in place**, rather than using shaded copies, so paint unlocks and the store-cart swap keep working.
- **Bevels are a custom 44-triangle box**, not three.js's rounded box (300 triangles). The rounded box made the loading dock 4.2 times its triangles; this one adds 1 to 6.5%. Thin slats (under 10 cm) and big slabs stay square.
- **Contact patches belong to their course** and show only on the active one, because courses are cached, not rebuilt. The rider's patch appears only once thrown clear; while seated, the ride's patch covers it. The Meshy fans get none, since the crowd re-creates them for each course.
- **Outlines go on the rider and the ride's chunky painted parts only** (6 mm). On thin tubes the line read as fat cartoon wire. Skin gets no extra rim, because it already has a warm one and a second glowed.
- **Surface variation stays off ride frames**: world-space noise swims across a moving object.
- **The colour-variation shader now has its own program key.** Before, three.js could share one compiled program between materials with the same textures, so pavers drew with concrete's strength. The fix restores what was authored.
- **Leaves spawn inside the camera's view** and recycle when they leave it. With the moving title camera, spawning around the course left 37 of 40 off screen.
- **Phone anti-aliasing stays on.** It measured within budget. The measurement times the frame on this machine's software renderer, so the fill cost on a real phone GPU is not fully captured. Turning it off is one constant (`PHONE_FXAA` in `src/10-core.js`).
- **Safety Gear keeps its description lines.** They say what each item protects, and an item you cannot afford has a disabled button that can never take focus, so a focus-only line would never show for it.
- **Parked store carts carry no outlines.** They are props, and the outline is for the ride you are on.
- **A locked ride shows its icon, a lock and its star cost, not its name**, as designed. The name stays in the button's tooltip and for screen readers.

## Checks

- **`look.js` (new, browser).** Its sections each failed before their change:
  - `shading`: courses, rides, rider and crowd carry baked shading, course means stay between 0.82 and 0.88 (not muddy), and no visible mesh asks for vertex colours it lacks.
  - `bevels`: box props are bevelled, colliders are unchanged, and course triangles stay within +20%.
  - `contact`: patches under the rider, ride and characters, fading with height. The count holds after visiting every course twice.
  - `rim`: rim and outlines on the rider and ride, hidden in x-ray. Outlines cost 8 draw calls (2.7%).
  - `ambient`: sway on the leaf materials, 40 drifting particles, stillness with Reduce motion, one particle mesh after every course twice, separate shader programs per variation strength.
  - `quality`: switching phone → high → phone keeps contact shadows, rim and sway, sets contact opacity 0.55 / 0.3, and keeps FXAA on both.
- **`menus.js` (new, browser).**
  - `title`: all 20 icons draw; visible words at most 60% of 1.48 (85 of 203); every course keeps its full name; the detail line follows the selected course; a locked ride keeps its full name for screen readers; Shop and Controls keep their full names; the Daily row opens its details and friends board; the 720p column does not scroll; the challenges chip opens with Enter and a controller's A button, and Escape closes it and returns focus without opening Settings; Crash now fits the iPhone 13 screen.
  - `shop`: every Safety Gear card keeps its coverage line; every price shows the coin and keeps "for N credits" for screen readers; the Wardrobe shows one joke line at a time; a locked item shows the lock.
  - `report`: one merged note, the achievement inside the rank card, three challenge chips with progress ("17,887 / 20,000"), and at most 75% of 1.48's words (51 of 74).
- **`friends-board.js`** opens the Daily row's details before its friend-code steps. Its assertions are unchanged.
- **Performance** (the 1.47/1.48 method: iPhone 13, phone setting, during a crash, four outfits, two rounds, all three builds in one session on this machine):

  | Build | Draw calls | Triangles | Frame ms (range) | Frame ms (mean) |
  |---|---|---|---|---|
  | 1.48 | 261–264 | 301k–309k | 7.10–11.56 | 8.75 |
  | 1.49 without FXAA | 266–270 | 303k–312k | 7.37–8.35 | 7.86 |
  | 1.49 (shipped, FXAA on) | 268–271 | 304k–311k | 7.34–8.20 | 7.73 |

  Draw calls +3%, triangles +1%, frame time no higher than 1.48 (budget: +10%, +20%, +5%). 1.48's times were noisy in this session (the 1.48 notes measured 6.2–6.7 ms on a quieter run), so the frame-time result reads as "no slower", not "faster".
- **Screens checked** on a 1280×720 desktop and an iPhone 13: title, Gear Shop, Wardrobe and report, before and after.
- **Full suite:** 49 of 49 pass. It ran in two halves at the release commit: 24 tests in a second cloud session, 25 here. The rounded-edges check failed on the Freight Yard there (+23.8% triangles, budget +20%). The row of parked store carts was copying the player's cart with its new outline shells: 96 shells and 24.6k triangles, which the outline setting never reached. The carts now copy only the cart parts, and the course is back to +6.5%. look.js, set-dressing, regress, rides, bail-at-lip and web-build were re-run on the fixed build, and all pass.

## Published

Version 1796958231-5741 of the public artifact (https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7) carries 1.49.0. Only `game.js` and `index.html` changed; both served files match the build (sha256 bd28e163… and 642df146…). Models, sounds and rapier.wasm are unchanged from 1.48.
