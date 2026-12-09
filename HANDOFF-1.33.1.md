# Fracture Fest 1.33.1 — review of 1.33

1.33.1 is 1.33 as packaged plus three small changes from an independent review. 1.33's own notes are in `HANDOFF-1.33.md`. Save keys are unchanged.

## What the review checked

- **Bundle.** The 1.33 bundle applies to `85833ea` as a fast-forward. Rebuilding from source reproduced the packaged `index.html` byte for byte (SHA-256 `9768231821ff…`).
- **Code.** Every source change was read:
  - the camera move into `src/59h-camera.js` and its shoulder view
  - the contact-based Called Shot verdict
  - the bail-timing replay and the tutorial bail fix
  - the title, Rider options and phone HUD layout
  - the dusk fill
- **Tests.** No test was weakened. The Called Shot cases changed moves because the verdict now follows the real first contact; they still cover four hits and a miss. `FF.manualFrames` stops the real-time loop so a slow screenshot or download cannot change the scene under test.
- **Suite on 1.33 as packaged.** 30 of 31 passed in one parallel run. `set-dressing.js` lost its saved layout on an instant reload under load. It passed when run alone, with no stale reload. This is the known timing sensitivity of Chromium's localStorage writes, not a game fault.
- **Play checks.** Crash Arcade and Safety Trials were played at 1280×720 and at 390×844 with touch. Arcade ran an early bail, the report and the bail replay; Safety ran a launch, a brace and the report. Both screenshot tours were run. There were no console errors.
- **Camera.** The tumble-camera check came back as 1.33 describes. Across the Parkade, Mercy ramp and Car Wash, the longest blocked view was one 100 ms sample and the chest never left the screen. No camera change was made.

## Changes in 1.33.1

- **Watch your bail.** The bail tip on the Arcade report ("Early by 0.14 s…", "Late by…", "Perfect bail…") ends with a small **Watch your bail ▸** link. It opens the replay straight into the Bail timing segment, and it appears only when the run recorded a bail press. This was handoff suggestion 3. It is a link in the tip, not another report button, so the action row stays as it was.
- **Rank on the fold.** 1.33 moved the Rider Rank badge into the closed Rider options fold, which hid progress from the title screen. The fold's label now shows it, for example "Rank 1 · Intern".
- **Safety medal strip on phones.** The five-stage medal strip on the Safety report split words at 390 px ("Skatepa rk", "Unmed aled"). Under 520 px it is now three columns and two, words no longer break mid-word, and "Unmedaled" reads "No medal".

## Tests

- `bail-at-lip.js` now also clicks **Watch your bail** on the report and checks that the replay opens on the bail segment.
- The full suite (`tools/run-tests.sh`, four at a time) passed 31 of 31 on 1.33.1, `set-dressing.js` included.
- Both screenshot tours ran on 1.33.1 with no console errors.

## Follow-ups

- In the phone Safety tour, the medic jogging to the mat can pass between the camera and the rider for a moment just after landing. A frame later the judges shot is clear. The medic is not part of the camera's occlusion check.
- `set-dressing.js` reload flake under parallel load (see above).
- Called Shot odds tiers predate contact judging; a balance study could recalibrate them.
