# Fracture Fest 2.12.0 · Simple Arcade controls

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.11.1.md)

Simple is the default in Crash Arcade. Hold to charge, release to roll, hold again on orange to bail and flail, then release to pose. The last direction selects the pose. With no direction, you get Starfish. A quick release before the lip queues the pose. After impact, a rebound still needs a separate tap.

Settings → Arcade controls → Advanced restores the previous charge speed and manual pose controls. The two modes remember Bail Focus separately. Air slow motion follows the existing preference. Safety and Dispatch keep their own inputs.

The input state lives in `src/modules/simple-controls.mjs`. The input handlers in `src/60-game.js`, air guide in `src/59-aerial.js` and scoring in `src/59a-style.js` share that state. The frame clock in `src/modules/run-clock.mjs` carries small display timing errors into the next frame. The simulation still ticks at 60 Hz. Balanced uses fewer pixels on high-density screens. High still uses the original resolution and effects.

Run the build and verification steps in AGENTS.md. For browser checks use `node tools/tests/simple-controls.js`, `node tools/tests/flight-controls.js`, `node tools/tests/bail-focus.js` and `node tools/tests/refresh-rate.js`.
