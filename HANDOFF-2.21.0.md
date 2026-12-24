# Fracture Fest 2.21.0 · Crashdown

[Play](https://markjrogers92.github.io/fracture-fest/) · [Player instructions](README.md) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.20.0.md)

Crashdown adds a landing choice to the existing charge, bail and bounce sequence. The title screen stays the same. Try **Crash Arcade → Stunt Book → Aftershock** to practice or choose **Freight Yard** for a field of loose cartons.

## Controls and physics

- A fresh neutral press and release within 0.21 seconds of playing time commits the dive. The bail release, a hold, a direction, a pose, canceled touch, lost focus or disconnected controller cannot commit it. An earned bounce takes priority, including a bonus bounce from the empty cart hitting props.
- The first intentional bail opens the move. An impact, a successful drop or a rebound ends the opportunity. Daily Shift, local Party, tutorials and special events retain their own rules. Career uses the physics without adding Style.
- The orange marker uses a Rapier query against the course and props. It excludes the rider and cart. A target needs more than 1.3 m of room. The white marker remains the ordinary flight forecast. Moving obstacles, rotation and continued steering can change the actual landing.
- The impulse preserves limb motion relative to the centre of mass. The first solid impact sends a 3.4 m shockwave into at most 12 nearby loose props. Solid walls and floors block the impulse. Fixed rigs still need their own trigger. The score breakdown records the drop height, surface and number of props moved.

## Presentation and saves

- The flight card shows the current device and moves aside for either target. On touch the main button changes from Bail to Slam to Bounce. The camera keeps the rider and target in view and delays a close-up briefly for the wave.
- Impact Cam reuses recorded poses at three-quarter speed. It checks alternate camera angles and can use the original line of sight in tight spaces. The short cut keeps props in colour. Full replay retains X-rays. Scrubbing reconstructs the effects from recorded clocks without applying physics again.
- Crashdown contributes 450 Style. Following it with Rebound as the first signature awards Aftershock and the usual 1,000 signature bonus. Both use the existing Stunt Book ranks. Prior discoveries and ranks carry forward. No save reset or new storage key is required.
- The core files are `src/modules/crashdown.mjs`, `src/59a3-crashdown.js`, `src/59c1-crashdown-fx.js`, `src/59h-camera.js` and `src/57-replay.js`. The ordered source bundle shares these definitions across the input, HUD, Style and Stunt Book modules.

## Release checks

Follow the [standard build and manifest checks](HANDOFF.md). Run these against the rebuilt game.

```sh
node --test tools/tests/*.test.mjs
node tools/tests/crashdown.js
node tools/tests/stunt-school.js
SCHOOL_TOUCH=1 node tools/tests/stunt-school.js
node tools/tests/flight-controls.js
node tools/tests/rebound.js
node tools/tests/hud-clear.js
node tools/tests/landing-guide.js
node tools/tests/replay-moments.js
node tools/tests/fracture-cinema.js
node tools/tests/lean-fest.js
```

Set `FF_TEST_URL` to the published game URL for the live Crashdown check. Browser checks use separate profiles and leave player saves alone. The broader suite includes historical menu routes removed in 2.20.0. Compare failures against that release when checking for regressions.
