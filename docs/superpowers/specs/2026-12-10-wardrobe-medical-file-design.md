# Rider Wardrobe and Medical File — design

Status: approved by the user · 2026-12-10 · two releases: 1.45 (Wardrobe), 1.46 (Medical File)

## Why

- **The credit surplus.** The five Safety Gear items cost 414 credits in total. Career stars, Rider Rank and
  Safety pay out more than 2,500, so after a few hours credits have nothing left to buy. Arcade players can't
  even open the shop: the Gear Shop button shows only in Safety and Career (`src/60-game.js:1474`).
- **The look.** The user's standing rule is that every pass must improve efficiency and visuals, never make
  anything look worse. Cosmetics appear in every crash, replay, clip and postcard.
- **Long-term goals.** The Medical File gives lifetime stats and achievements a home. Some achievements unlock
  Wardrobe items, which ties the two features together without paying out more credits.

## Goals

- A Wardrobe that turns spare credits into hats, back props and x-ray film tints.
- A Medical File screen with lifetime stats, a skeleton coloured by lifetime breaks, and about 16 achievements.
- Both features ride inside the existing save. The save export (`FFSAVE1`) moves every `ff-*` key except the
  settings, so the two new keys transfer without any extra work.

## Non-goals

- No gameplay effect from any cosmetic: no armour, no score, no physics.
- No bruise tint on the Shaggy rider in this pass.
- Ghost sharing and colour-safe cues are on hold, at the user's request.
- No online features.

## Anti-goals (failure even if it works)

- A cosmetic that clips badly through a rider, hides the face during the report, or looks cheap next to
  the existing art.
- A measurable frame-time cost while riding, or a slower first load.
- An x-ray film tint that makes the red broken bone harder to read.
- Lifetime stats that are wrong or that count replays, the tutorial or test runs.

## Constraints

- One offline `index.html` with no runtime network calls. The web build in `dist/` splits the models out, the
  way it already does for the other Meshy files (`tools/build.mjs` `splitGLB`).
- The UI must work at desktop (1280×720) and phone (iPhone 13) sizes, by keyboard and by controller. The shop
  stops keys from leaking to the game, the same way it does today.
- Tests move with the code; no test is weakened or skipped.
- Each release does all of the following:
  - writes `HANDOFF-1.4x.md`;
  - bumps the version in `src/00-head.html`, `package.json` and `package-lock.json` (two occurrences);
  - updates the README link line and the HANDOFF-REVIEW line;
  - runs the full suite;
  - publishes to the public artifact in patch mode and checks the hashes.

## Approaches considered (Wardrobe models)

- **A. Every item built in code from simple shapes**, like the helmet and pads today. Adds no bytes and
  costs no credits. Items come out clean and low-poly.
- **B. Every item generated with Meshy.** More detailed, but about 0.3–1 MB each, several MB in total, plus
  Meshy credits. This works against the efficiency rule.
- **C. Mostly A, plus two Meshy showpiece items.** **The user chose C.**

The showpieces are the **Golden Crown** (the top hat) and the **Rocket Pack** (the top back prop). Each
showpiece:

- Is one Meshy text-to-3D model, preview plus refine. Meshy's free dry-run estimate is 30 credits per model,
  so about 60 credits for the pair.
- Needs a new ask, with its cost, before any rerun or extra variant.
- Is cut down to a GLB of 250 KB or less (fewer triangles, textures at 512 px or smaller). The other props
  are 350–750 KB each; these are smaller because they sit on a small part of the screen.

## Wardrobe

### Catalogue

| Slot | Item | Price | Built | Unlock |
|---|---|---|---|---|
| Hat | Hospital Cap | 60 | code | — |
| Hat | Traffic Cone | 80 | code | — |
| Hat | Crash Test Dummy Dome | 120 | code | — |
| Hat | Stunt Visor | 150 | code | — |
| Hat | **Golden Crown** | 350 | Meshy | Rider Rank 11 (Chief of Crash) **or** the "Complete Skeleton" achievement |
| Hat | Head Bandage | — | code | achievement only (1.46) |
| Hat | Ortho Halo | — | code | achievement only (1.46) |
| Back | IV Drip Pole | 140 | code | — |
| Back | Cardboard Wings | 160 | code | — |
| Back | **Rocket Pack** | 240 | Meshy | — |
| Back | Hospital Gown Cape | — | code | achievement only (1.46) |
| X-ray film | Classic Navy | free | — | owned by everyone |
| X-ray film | Phosphor Green | 120 | — | — |
| X-ray film | Thermal Amber | 180 | — | — |
| X-ray film | High-Contrast Noir | 200 | — | — |

- Everything for sale comes to **1,800 credits**. That is enough to absorb the surplus and still leaves a goal.
- The three achievement-only items ship with the Medical File in 1.46. The 1.45 Wardrobe has no slot for them yet.
- Each slot can be empty ("None"), except the film slot, which always has a tint.

### Behaviour

- **Storage:**
  - `ff-wardrobe-v1` holds `{ owned: string[], equipped: { hat, back, film } }`.
  - The data is checked on read: unknown ids are dropped, and a broken save falls back to nothing owned and
    Classic Navy.
  - Credits come from the Gear wallet through a new `Gear.spend(cost) → boolean`. It persists the wallet and
    refreshes every `[data-gear-balance]`.
  - A purchase writes the wallet first, then the wardrobe. If the second write fails, the item stays owned
    for the session.
- **On the rider:**
  - Hats are children of `RV.head.g` and back props of `RV.chest.g`, the same pattern as `addSafetyGear`.
    The **Big Head** mutator then scales the hat with the head for free.
  - Each rider (Classic, Shaggy, Patient) gets its own small offset and scale per slot, so a hat sits on that
    rider's head rather than floating or sinking.
  - When the Safety helmet is showing, the hat sits on top of the helmet.
  - Cosmetics show on the title idle rider, during runs, in replays, clips and the postcard. They do not show
    on the ghost rider.
  - Cosmetics hide in the x-ray view, like the safety gear. The film tint is what the x-ray view shows.
  - Cosmetic meshes never collide; they are visual only.
- **Rocket Pack:** sparks and a short flame burst when the rider bails (Arcade) or is thrown clear (Safety).
  The effect reuses the existing particle system: no new per-frame allocation and no extra lights.
- **Film tints:**
  - A tint changes `xrayMat.uniforms.uColor` and the x-ray backdrop tint in the grade pass.
  - The red broken bone and its label must stay at least as readable as on Classic Navy. This is checked with
    a screenshot of each tint over the same frame.
  - The Meshy riders' own x-ray material (`ghost` in `35-meshy-rider.js`) follows the same tint.
- **Shop UI:**
  - The Gear Shop dialog gets two tabs: **Safety gear** (today's content, unchanged) and **Wardrobe**.
  - The title-screen button shows in every mode. In Arcade it opens on Wardrobe. In Safety and Career it opens
    on the tab used last.
  - Wardrobe lists three sections: Hats, Back, X-ray film. Each row shows the item name, a one-line joke
    description, and a button reading Buy · N, Wear, or Wearing.
  - Locked items show their unlock condition instead of a price.
  - Choosing an item you don't own **tries it on**: the rider wears it while the shop is open, and nothing is
    saved until Buy. Closing the shop takes off anything not bought.
  - So that the rider can be seen while trying things on, the Wardrobe tab uses a lighter backdrop and sits to
    one side on desktop. On phones, where the dialog covers the screen, a **Preview** button hides the dialog
    until the next tap.
  - Uses the existing shop styles and the `UI.sound('open')` / `UI.arrive()` feedback.

## Medical File

### Stats

- **Storage:** `ff-stats-v1`, validated on read like the wardrobe.
- **Recorded:** once per finished run, inside `showReport()` and `showSafetyReport()`.
- **Not recorded:** replays, the tutorial, or anything else that never reaches a report. A guard makes sure one
  run is never counted twice.
- **Fields:**
  - runs by mode (Arcade, Safety)
  - total Arcade score
  - total medical bill
  - total fractures
  - breaks per bone key (the same keys `skeletonSVG()` draws)
  - longest air (`RUN.maxAir`)
  - best combo multiplier
  - runs per course and per ride
  - `since` (the date stats began)
- **Existing players:** stats can't be rebuilt from older saves, so counters start at zero. The screen says
  "Since 10 Dec 2026" (the date of the first recorded run) so nobody thinks their history was lost.

### Achievements

- About 16 achievements. Each is a stable id, a name, a one-line description and a check.
- Checks run when a run is recorded, and once when the file is opened.
- Achievements that existing saves can prove are **granted from the save on first open**: Career stars, Rider
  Rank, the Safety gold circuit, Iron Patient laps, Daily days.
- When a run newly earns an achievement, the report shows a short "Achievement: Name" line. It never shows a
  pop-up during play.

| Achievement | Condition | Unlocks |
|---|---|---|
| First Admission | finish any run | — |
| Regular | 50 runs | — |
| Frequent Flyer | 250 runs | — |
| Bone Collector | break 10 different bones, lifetime | Head Bandage |
| Complete Skeleton | break every bone on the chart at least once | Golden Crown (also unlocked at Rank 11) |
| Hang Time | 3.0 s of air in one run | — |
| Chain Reaction | reach the top combo multiplier (×8) | — |
| Called It | land a Called Shot long shot | — |
| Full House | every prop type in one run (the existing FULL HOUSE) | — |
| Every Course | finish a run on every course | — |
| Every Ride | finish a run on every ride | Hospital Gown Cape |
| Gold Circuit | all-gold Safety circuit (the existing milestone) | — |
| Iron Patient | reach lap 3 of Iron Patient | Ortho Halo |
| Season Finale | all Career stars | — |
| Chief of Crash | reach Rider Rank 11 | — |
| Top of the Board | be first of your friends board on a day | — |

The builder sets the exact threshold for Hang Time from recorded `RUN.maxAir` values. The
rule is that each one should be reachable with practice and none should be free.

### Screen

- A **Medical File** button on the title screen, next to the Gear Shop.
- It opens a `<dialog>` styled like the patient report's paper chart.
- **Header:** patient file number and "Since …".
- **Totals row:** runs, fractures, bill, longest air, best combo.
- **Skeleton heatmap:** reuses the `skeletonSVG()` drawing, with each bone coloured on a pale-to-deep-red scale
  by its lifetime break count, plus a small legend. It needs a variant of `skeletonSVG()` that takes a colour
  function instead of reading the current run.
- **Most-broken list:** the top 3 bones.
- **Achievements list:** earned ones with their date, locked ones greyed with their condition. If an
  achievement unlocks an item, the item is named.
- The same keyboard, controller and phone rules as the shop.

## Testing

- **Unit-level, in a vm sandbox like `career-progress.test.mjs`:**
  - wardrobe read/validate
  - spend and buy
  - try-on is never saved
  - locked items can't be bought
  - stats recording once per run, skipped for replays and the tutorial
  - achievements from a seeded save
- **Browser test over local http, like `friends-board.js`:**
  - buy and wear a hat, reload, and it is still worn;
  - film tint changes the x-ray colour;
  - the Arcade title shows the shop button;
  - the Medical File opens and shows a seeded stat and a seeded achievement;
  - the save export round-trips both keys.
- **Screenshots at desktop and phone:**
  - each hat on Classic and Shaggy, with Big Head;
  - each film tint over the same x-ray frame;
  - the shop's two tabs;
  - the Medical File.
- Full suite before each publish.

## Left to the builder

- Shapes and materials of the code-built items, within the "must not look cheap" anti-goal.
- Per-rider offsets.
- The Meshy prompts.
- Exact colours of each film tint.
- Achievement thresholds noted above.
- Item descriptions (short, in the game's deadpan voice).
