# Fracture Fest 1.33 — gameplay and visual review

Based on 1.32 at `85833ea`. Rebuild with `npm ci && npm run build`. The generated root HTML contains the game and assets and opens offline. Existing save keys are unchanged.

## Reviewing your bail

After a manual Arcade bail, open **Watch replay → Bail timing**. The replay starts up to 0.75 seconds before the accepted press and ends up to one second after the rider separates. The status changes from **Approaching** to **Bail pressed** to **Rider released**. This makes the delay between locking in a press and leaving at the lip visible. An immediate release can go directly to the released state. The header uses the run's own perfect/early/late verdict. Scrubbing, replay speed, clip export and returning to the full run work on the selected segment. Automatic spills and Safety launches have no recorded bail press.

The strongest-impact marker now appears only when its time falls inside the selected replay interval. Previously it could render beyond the slider on a best-trick replay.

## First-run tutorial

The bail prompt used to keep the tutorial at 4% speed after it accepted the button press. It now dismisses the prompt and resumes normal speed as soon as the bail is queued, so the rider reaches the lip promptly.

## Called Shot

The verdict now uses supporting contact between a rider body part and a course surface after a qualifying flight. The previous implementation inferred the lowest body part when its airborne estimate ended. A departing cart or a scrape against a wall could give a misleading impression of what had happened. The new check runs before injury awards for that contact batch so a successful call can multiply the first impact. The ER report names the landed part, surface and airborne time.

## Presentation

- The title puts launch controls ahead of secondary options and the Daily card. Rider options group optional customization. On a portrait phone, set dressing can be expanded when choosing props and collapsed for an unobstructed approach.
- The tumble camera checks the line between the actual smoothed camera position and the rider. It recovers its normal follow distance after an obstruction clears. The debug hook now returns the currently selected course group, which lets geometry probes follow course switches.
- Dusk uses brighter sky and ground fill light; hemisphere intensity moves from 1.05 to 1.10. This adjustment keeps the dusk sky and exposure settings intact.

## Camera and phone HUD

The phone approach camera keeps the deck-side viewpoint and biases the look direction 78% toward the rider’s chest. It checks the actual sightline for obstructions during aim and roll. At 390 × 844 the old composition placed the seated rider’s head past the right edge on the Steps, Parkade and Mercy ramp. A first centering pass could put the Plaza wall in front of the cart. The regression now checks both projection and an unobstructed sightline. Desktop framing and the set-dressing preview keep their own composition.

If a tumble obstruction would pull the camera within 2 m of the rider, the camera checks alternate sides. It keeps a clear side until the original line has 2.8 m of room. Across 225 samples taken 100 ms apart on the Parkade, Mercy ramp and Car Wash, the chest stayed on screen throughout. Four samples had a blocked line, each for one sample. The nearest sampled camera distance was 2.15 m. Camera code now lives in `src/59h-camera.js`.

On phones the combo and crowd multipliers share a row. The injury feed sits beneath the actual score panel, including ghost pace and trick messages, and moves up when those rows disappear. In Safety, the judges now sit beneath both the brace dashboard and the injury feed. A 390 px phone screenshot exposed the first judge covering the brace reserve.

## Verification

Install browser test dependencies with `npm ci --prefix tools/tests`. Use `npx --prefix tools/tests playwright install chromium` or set `FF_CHROMIUM_PATH` to an installed compatible browser. Run `tools/run-tests.sh` from the project root. The runner discovers acceptance tests, runs the Career and tutorial flows directly from the offline file, records per-test logs and returns failure when an acceptance case fails. `FF_TEST_JOBS` controls parallelism.

`bail-at-lip.js` now scrubs both early and perfectly timed Plaza replays through all three input/release phases. Called Shot tests exercise real landing routes and the contact rules. Responsive-layout and camera checks cover the revised presentation. Desktop and phone screenshot tours are available through `node tools/tour.js desktop` and `node tools/tour.js phone`.

The Career regression boots Chapter 2 using a consistent stars-and-goal-masks fixture after verifying that progress persisted. The rank test opens Rider options before checking the visible badge and XP text. Postcard tests hold the chosen frame during PNG export, and the tutorial verifies its completion flag. The phone HUD test includes a 320 px viewport and a fully populated score panel. The screenshot tour advances the game explicitly between captures so a slow screenshot cannot miss the selected moment.

All 31 acceptance files passed across the suite and targeted reruns. The initial suite passed 28. The three reruns covered Career save fixtures, the queued-bail tutorial fix through the saved completion flag, and Set Dressing with a fresh browser page for Daily Shift. The full suite was not repeated after the tutorial-only runtime correction. Desktop and emulated phone screenshot tours completed without console warnings or errors. The settle camera kept the rider visible in 240 of 240 samples. A clean rebuild produced the identical offline HTML.
