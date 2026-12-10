# Fracture Fest 1.46 | Medical File

The second half of the wardrobe and medical file work. 1.45 added the Rider Wardrobe. 1.46 adds lifetime stats, 16 achievements, a Medical File screen to read them, and the three Wardrobe looks that only achievements unlock. Design: `docs/superpowers/specs/2026-12-10-wardrobe-medical-file-design.md`. Plan: `docs/superpowers/plans/2026-12-10-wardrobe-medical-file.md`.

## What the player gets

- **Every finished run is filed.** That covers Arcade and Safety runs, including Daily Shift, Career and Iron Patient stages. Tutorial runs are not filed, and neither are replays (they never reach a report). A run is filed once, however often its report is drawn.
- **The Medical File** opens from the new **Medical File** button on the title, in every mode.
  - **Header:** "Medical File · Patient #XXXXXX", where the number is a hash of the first filing date, and "Since d Mon yyyy".
  - **Totals:** Runs, Fractures, Bill, Longest air (`x.x s`) and Best combo (`×n`).
  - **Skeleton heatmap.** The report's X-ray skeleton, with every bone ever broken coloured from `#ffb3a8` (broken once) to `#c4001a` (the most-broken bone). A legend shows the range.
  - **Most broken:** the top three, such as "Left femur ×5".
  - **Chart:** Arcade runs, Safety runs, Arcade points, bones broken out of 34, and courses and rides finished on.
  - **Achievements:** all 16. Earned ones show their date and any Wardrobe item they unlocked. Locked ones are greyed and say what they need, and which item they unlock.
  - **Empty save:** "No admissions yet. Crash something."
  - **Controls.** Escape, Done or B/Start on a controller closes it. While it is open the game ignores its keys, so P and R do nothing. The d-pad walks the achievement list. On a phone it is one scrolling column with the totals on two rows.
- **Achievements on the report.** A run that earns one adds a line under the rank, for example "Achievement · Bone Collector · unlocks Head Bandage in the Wardrobe".
- **Achievement-only Wardrobe items.** The Head Bandage (Bone Collector), Ortho Halo (Iron Patient) and Hospital Gown Cape (Every Ride) are never sold. Once earned, they show **Wear** in the shop. Until then they show "Earn ...". The Golden Crown now also unlocks with Complete Skeleton, as well as at Chief of Crash.

| Achievement | Needs | Unlocks |
| --- | --- | --- |
| First Admission | finish a run | |
| Regular | 50 runs | |
| Frequent Flyer | 250 runs | |
| Bone Collector | 10 different bones broken | Head Bandage |
| Complete Skeleton | every one of the 34 bones on the chart | Golden Crown |
| Hang Time | 2 seconds in the air in one run | |
| Chain Reaction | the ×8 combo cap | |
| Called It | land a Called Shot long shot | |
| Full House | mattress, carts and wet floor in one run | |
| Every Course | a run on each course | |
| Every Ride | a run on each ride | Hospital Gown Cape |
| Gold Circuit | the gold Safety circuit milestone | |
| Iron Patient | reach lap 3 of the Iron Patient | Ortho Halo |
| Season Finale | every Career star | |
| Chief of Crash | Rider Rank 11 | |
| Top of the Board | lead your friends board on a day at least one friend also played | |

**Older saves.** Five achievements can be proven from progress saved before 1.46: Gold Circuit, Iron Patient, Season Finale, Chief of Crash and Top of the Board. They are granted, dated the day they are noticed, the first time the Medical File or the Gear Shop opens.

## How it is built

- **`src/55f-stats.js` (`Stats`).**
  - **Storage.** New key `ff-stats-v1` = `{v, since, runs: {arcade, safety}, score, bill, fractures, bones, maxAir, combo, courses, rides, lastRun, got}`.
    - Checked on load: unknown bones, courses, rides and achievements are dropped; counters must be positive whole numbers; one run's values are capped at 10,000,000.
    - If writes fail, the session keeps counting in memory.
    - Save transfer carries the key like every `ff-*` key.
  - **`record(entry)`** files a run and returns `{earned}`. The `runId` is the admission time plus the course; a repeat of the last id is ignored. Ribs are counted per side (`ribs-L`), and joints are not bones.
  - **`sync()`** grants what the save already proves. Each check runs in a `try`, so a module that is not ready yet counts as "not yet".
  - **`open()`, `isOpen()`, `close()`** drive the dialog. The dialog's style lives in the module, the way the Gear Shop's does.
- **`src/60-game.js`.**
  - `recordRun(score, bill)` is called by both reports. Bones are injuries of tier 3 and up, the fractures. Arcade files its base total and the report's bill. Safety files a score of 0 and its bill.
  - `RUN.peakCombo` follows the combo multiplier in Arcade.
  - `skeletonSVG(color = boneColor, glowId = 'glow')` takes a colour function, so the report draws this run and the file draws the heatmap. Each bone now carries `data-bone`.
  - The Medical File is frozen and kept out of the keys and the gamepad the same way as the Gear Shop.
- **`src/59f-called.js`** marks `RUN.called.long` on a hit, for Called It.
- **`src/54b-wardrobe.js`.**
  - An unpriced item counts as owned once its achievement is earned.
  - Its first read of the save runs before `Rank` and `Stats` exist, so those lookups are guarded.
  - `Stats` calls `Wardrobe.reload()` once it is defined, deferred to a promise callback, so an equipped achievement item is still worn after a reload.
- **`src/54-gear.js`.** Opening the shop runs `Stats.sync()` first.
- **Test hook.** `FF.Stats`.

## Decisions made while building

- **Hang Time is 2.0 s, not the planned 3.0 s.**
  - A probe played 60 perfect-bail runs: five courses, three charges, with and without a flip, with and without Bullet Time.
  - Air time was 1.62 s at the median and 2.08 s at the 90th percentile, with a longest of 2.37 s. No run reached 3.0 s.
  - The plan said that if fewer than 1 in 20 good runs reach the goal, it becomes the 90th percentile rounded down to the half second.
- **A "Chart" list was added beside the skeleton.** On desktop the right column was mostly empty. Everything in it was already saved.
- **The keys test presses P and R, not Space.** Space on the focused Done button is an ordinary button press and closes the file.

## Checks

- **`medical-file.test.mjs` (13 unit tests).** Covers:
  - the first run and recording once per run id
  - bones accumulating, and ribs folding per side
  - Bone Collector's bandage, and Complete Skeleton's crown below rank 11
  - the run-based achievements (with the new 2.0 s Hang Time), every course and every ride, Regular and Frequent Flyer
  - the save-proven achievements: an old gold circuit, Iron Patient lap 3, every Career star, top of the friends board
  - a malformed save, clamped numbers, `data()` returning a copy, and the save surviving a reload
  - all 16 achievements named, with unlocks that match the Wardrobe
- **`medical-file.js` (browser).**
  - The title button opens the file in Arcade and in Safety.
  - A seeded save shows the right totals, heatmap colours, most-broken order and dates, and a locked row names its item.
  - P and R stay in the file. Escape and Done close it.
  - The save export round trip keeps `ff-stats-v1`. An empty save shows the empty text.
  - A played run puts "Achievement · First Admission" on the report and counts in the file.
  - It fits an iPhone 13 with no sideways scroll and a 42 px Done button.
  - Screenshots at desktop and on the phone.
- **`wardrobe.js` additions.**
  - The halo and cape read "Earn ..." without their achievements.
  - The halo shows **Wear** with Iron Patient, and wearing it puts the halo on the rider.
  - An equipped bandage and cape are still worn after a reload. This failed before the deferred reload.
  - A pre-1.46 Iron Patient best unlocks the halo when the shop opens. This failed before the shop's sync.
  - The gallery screenshots now include the three new items on all three riders.
- **Screenshot review.**
  - On the phone, the bill wrapped mid-number. The Bill tile now spans two columns there.
  - The heat legend sat on the Achievements heading and now has room.
  - The chart's row lines broke in the middle and now run full width.
- **Layout.** `responsive-layout.js` passes at 1280 × 720, 390 × 844 and 320 × 640.
- **Suite:** `bash tools/run-tests.sh`: 45 tests, 0 failed.
- Version 1.46.0. Published to the public web build as version `1796924243-c6e8` (over `1796922311-e048`). Only `game.js` and `index.html` changed; both live sha256 values match `dist/`. The host raised no review warning, which confirms the 1.45 crown and rocket-pack buffer fix.

## Open

- Achievements granted by `sync()` arrive silently, with no toast.
- The Medical File's achievement rows take focus for scrolling but do nothing when pressed.
- Ghost sharing and the colour-safe cues are still on hold, as the user asked.
