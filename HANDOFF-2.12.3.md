# Fracture Fest 2.12.3 · Advanced controls by default

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.12.2.md)

Advanced restores the original Arcade charge rate and manual poses with Shift, LT or Pose. Simple remains available under Settings → Arcade controls. Missing or invalid control settings use Advanced. An existing `ff-settings-v1` entry with `arcadeControls: "simple"` keeps Simple. The old format cannot distinguish a chosen mode from one stored when changing other settings. Each mode retains its own Bail Focus preference.

The title and Settings hints follow the input device and mapped keys. Pause → Controls lists pose directions for both modes when poses are available. Safety Trials and Dispatch keep their separate controls.

Run the checks in [AGENTS.md](AGENTS.md), then `node tools/tests/simple-controls.js`, `node tools/tests/flight-controls.js` and `node tools/tests/bail-focus.js` for the control schemes, pose transitions, saved preferences and bail cues.
