# Fracture Fest 2.14.0 · Total Destruction

[Play](https://markjrogers92.github.io/fracture-fest/) · [Development guide](AGENTS.md) · [Previous release](HANDOFF-2.13.0.md)

Three new Roadshow venues bring the picker to 29. The new jump button focuses Copperhead Scrapyard. The wheelchair still unlocks the Mercy General Ramp choice. New Overdrive tours use rules 5 with all 28 cart venues. Saved tours and challenge links retain their original rules and route order. The new venues enter Daily Shift on December 21, 2026. Base targets use seven simulated charge levels per venue under normal, moon and glass conditions. These are scripted checks and do not measure human win rates.

- `src/29c-worlds.js` builds the crane, snowcat and pendulum using recorded Rapier motion. The stacks, sleds and atoms use existing displacement scoring and the same three-object challenge threshold.
- `src/38-destruction.js` records each detachable layer as a single event. A flying hubcap, spray of snow, broken atom ring, set of float bands or row of books leaves the existing body and scoring intact. The site barricades instead use the breakaway gate rules.
- The lodge gets alpine hills and snowfall, the scrapyard gets a desert backdrop, and the museum gets interior lighting. Reduced motion stops ambient drift.
- The three locations add nine Stunt Book stamps and 72 written Kit and June calls. No audio downloads or save migration are required.

Run the build and Node suite from [the project guide](HANDOFF.md). Browser checks include `worlds.js` for launch, Scout, scoring and replay, `spills.js` for impacts, rewind and restart, `premiere.js` and `menus.js` for the venue drawer, and `first-crash-warm.js` for cold starts.

### Regression fixes

The replay ramp uses recorded time on moving frames, so an X-ray already in slow motion still decelerates into the strongest impact. Frozen hit-stop keeps its original duration. The Set Dressing test checks both the glancing contact at 80% and the lower 50% approach that lands on the mattress. It still requires two paid bounces and a completed contract.
