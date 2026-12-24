# Fracture Fest 2.21.2 · Course Scout and Impact Bounce

[Play](https://markjrogers92.github.io/fracture-fest/) · [Previous release](HANDOFF-2.21.1.md) · [Player guide](README.md) · [Project guide](HANDOFF.md)

Course Scout moves the camera while the run stays paused and restores the original view on exit. Impact Bounce holds the direction sampled when the player presses Bounce. Reduced motion applies to the mall fountain. Older Simple saves use the same Bail Focus preference in the menu and during play.

The unfinished count follows the selected course group. Party has a larger touch target on small screens. Daily Shift details show the rules and obstacles. The menu lineup stays the same. Tests for retired modes use the existing handlers through `tools/tests/legacy-modes.cjs`, which is only loaded by the tests.

Run the [standard build and manifest checks](HANDOFF.md). The browser checks in `tools/tests/scouting.js`, `tools/tests/rebound.js`, `tools/tests/simple-controls.js` and `tools/tests/responsive-layout.js` cover the camera, quick inputs, saved preferences and tap targets.
