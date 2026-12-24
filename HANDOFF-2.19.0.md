# Fracture Fest 2.19.0 · Fresh Paint

[Play](https://markjrogers92.github.io/fracture-fest/) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.18.1.md)

This release keeps the existing modes, graphics settings, courses, scoring and saves.

- **Sun.** `KEYS` in `11-lighting.js` gives each Road trip venue its own sun angle, a little behind the rider and to one side, so the faces you see are lit. Level floors roll off the sun's reflection, which used to white out the bowling, airport and mall floors. `Look.leafy` lets leaves glow when the sun is behind them.
- **Ramps.** `29a-ramps.js` holds one design per Road trip venue: the deck texture, the edging and the side panels. The title and chevrons stay in the same places.
- **Scenery.** `13-scenery.js` places models from `src/modules/scenery-data.mjs`. That file is generated. To change a model, edit `tools/scenery/build.py` and run `blender -b --factory-startup -P tools/scenery/build.py` (Blender 5.2, about ten seconds), then `npm run build`. Models join each course's static batches and never add physics. Whoever places one also places its collider.
- **Arrival shot.** `59h1-arrival.js` flies from a Course scout view back to the cart, once per course per session, when a run starts from the Start or Next course button. The run is live underneath. Any key, tap or controller button cuts to the normal view and still counts as input. It does not play on a retry, with Reduce motion, or when something solid is in the way.
- **HUD.** `Aerial.dodge` measures the flight card and captions sit above it. The called shot has its own line under **POINTS**.

## Regression checks

Follow the [standard checks](HANDOFF.md). `node tools/tests/arrival.js` flies the shot on every course and checks that the key that skips it also charges the push. `node tools/tests/hud-lanes.js` covers the score label, captions and flight card on desktop and phone. `set-pieces.test.mjs` checks the ramps, sun angles and model data.
