# Fracture Fest 1.32 — changelog

1.32 is a polish pass. A screenshot tour covered every screen at a 1280 × 720 desktop size and an iPhone 13 size: the title, each course in Crash Arcade (aim, charge, roll, bail, air, impact, settle, report), Safety Trials, Career, the pause menu, Settings, Controls and the Gear Shop. Each item below was found in that tour.

## Phone HUD — `src/00-head.html`, `src/56h-guard.js`, `src/56b-safety-air.js`

- **Injury feed.** On a phone the feed started at 124 px, under the combo pill and the crowd meter. The called-shot chip can push those down to about 170 px, so the feed now starts at 186 px.
- **Security camera.** On a phone the guard's camera feed sat over the air card and the X-RAY tag. It now sits 26 px higher, and it steps aside while the air card is up. It comes back once you land.
- **Brace ring.** In Safety the ring follows the landing marker, so on a phone it could sit on the air card, with its WAIT label over the card's title. If the ring would cover the card, it now moves up until its label clears the card.
- **Safety guide text.** On a phone the Land step's line ("‹ › line up over the mat · ↑ ↓ feet down") was 19 px and wrapped to two lines, pushing the step chips into the air card. It is now 14 px (17 px for "Hold Brace now") and fits on one line.
- **Locked Safety stages.** The course card said "Medal at Civic Center Steps to unlock", five lines in a phone's narrow card. It now says "🔒 After Civic Center Steps"; the tooltip still gives the full condition.

## Tumble camera — `src/60-game.js`

The chase camera in the tumble had no check for what stood between it and the rider. On Mercy General Ramp the camera could end up behind the parked ambulance. On the Skyline Parkade a pillar could hide the rider.

Every 0.08 s while the rider is loose (not in an impact cut), the camera now checks its line to the rider's chest. Colliders block that line, and so do the course's drawn meshes, since buildings and walls are drawn without colliders. The rider and the cart, which is see-through wire, don't block it. If the line is blocked, the camera steps in along its own line (to 80, 62, 46 and 32 % of its distance, never closer than 2.2 m) until it can see the rider, and closes in fast. If it is blocked even at 2.2 m, it stays where it was. The settle camera already picked a clear side, and it is unchanged.

`chaseReach(p, direction, reach)` returns how far the camera can sit from `p` before something solid is in the way.

## Less on screen

- **Air hint (Crash Arcade).** The air card already lists hold Space + ↑ front flip, ↓ back flip and ← → roll, and the hint under it said the same thing again. The hint now only adds what the card leaves out: "Arrows alone steer your landing" (with the controller hint on desktop).
- **Report header.** The condition stamp landed on "FORM ER-206" at the right of the header. The form number now follows the hospital name ("CIVIC GENERAL HOSPITAL · FORM ER-206"), and phones hide it.
- **Bail wording.** The Perfect Bail challenge said "the stair lip" on every course. It now says "the lip strip", matching the report tip.

## Other fixes

- The Car Wash soap bubbles used `iridescenceThicknessRange`, which three.js reports as replaced. They now use `iridescenceThicknessMinimum` and `iridescenceThicknessMaximum`. The console is clean on every screen in the tour.
- `window.FF.courseGroup` is exposed for camera checks in tests and probes.

## Checked and left alone

- **Pause menu.** In the first tour shot its buttons looked faded, but that shot was taken mid fade-in. Fully open, the menu reads clearly.
- **Title on a 720 px screen.** The Daily Shift card scrolls under the sticky Crash now row, as designed in 1.14.

## Tests

The full suite passes on the 1.32 build: 26 Playwright acceptance tests, `careertest.js` and `career-progress.test.mjs` (28 of 28). New in the repository: `tools/run-tests.sh` runs that suite, and `tools/tour.js` takes the screenshot tour.
