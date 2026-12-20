# Fracture Fest 2.15.0 · Prime Time

[Play](https://markjrogers92.github.io/fracture-fest/) · [Development guide](AGENTS.md) · [Previous release](HANDOFF-2.14.0.md)

## Replay and FF TV

The director edits up to four shots. The worst fracture uses the recorded time of the first frame carrying that diagnosis. A nearby hit, trick or finisher can share the cut. The edit preserves both events when trimming, and the recorded X-ray camera remains in control for a scan. Reduced motion uses the single steady shot.

The seven-day FF TV library keeps its existing size and storage key. Clip metadata adds a roster ID, fracture tier, trick flag and displaced target count. Older recordings retain anonymous interviews. The four-second window can include a nearby fracture or stunt and keeps the original strongest hit available to Impact Lab. The comparison selects the most recent earlier saved run on the same course and ruleset.

## Cast and calls

All nine riders have written interview lines. The eight imported faces have individual brow, gaze and squint timing. A light landing shows relief on both the imported and original rigs. A knockout holds a fixed expression. New written booth calls bring the total to 1,416. No new recorded voices or media fetches were added.

## Checks

Use the build and Node commands in [the project guide](HANDOFF.md). The new deterministic tests cover cut boundaries, slow-motion footage, facial poses, speech, coverage of each booth topic and saved recap metadata. The browser tests cover real crashes, replay controls, export, FF TV, all imported faces, sound, X-rays and settings.
