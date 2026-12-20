# Fracture Fest 2.16.0 · Chain Reaction

[Play](https://markjrogers92.github.io/fracture-fest/) · [Development guide](AGENTS.md) · [Previous release](HANDOFF-2.15.1.md)

Open **All modes → Chain Reaction** and choose one of six events. Aim straight and launch at about 35% power. Try 65% in Rubber Avalanche to get in the path of the wrecking ball.

| Event | Venue | What falls |
| --- | --- | --- |
| Steel Rain | Construction Site | Steel pipes |
| Rubber Avalanche | Copperhead Scrapyard | Tires |
| Whiteout | Avalanche Ski Lodge | Snowballs |
| Meteor Shower | Kepler Science Museum | Meteorites |
| Sold Out | Black Friday Superstore | Vending machines |
| Cut the Lights | Movie Studio | Stage lights |

The striped beam and breakaway floor release a hinged ball. The post, overhead sign and catwalk can also take direct hits. Loose pieces can knock into the rider or set off the next collapse. Each new link within 1.4 simulation seconds increases the multiplier up to 5×. Expand the event line in the ER report to see the points for each link.

**Replay chain** shows the longest sequence at ¾ speed. It keeps the whole scene visible during the impact. The live run, full replay, crash reel and dedicated fracture replay retain the X-ray. The full replay has a Chain marker.

## Maintenance

- `src/39-chain.js` builds the visible pieces and the current Rapier bodies. Capture contacts inside the queue callback and release bodies after draining it. Each retry gets a new physics world and score ledger.
- `src/modules/chain.mjs` defines venues, awards and the mapping from simulation time to recording time. `RUN.demolition` is independent of the ordinary injury combo.
- `+chain` keeps records separate. Ordinary mutator selections are restored on exit. Daily Shift ignores event-only rules, and Hall links can only use this rule on its own at a supported venue.
- Run the standard [build and checks](HANDOFF.md), then `node tools/tests/chain-reaction.js`. Set `FF_BROWSER=webkit` to use Playwright WebKit. For Mac Safari, use an isolated local origin and check all six runs, the replay, retry and return to normal play on High. Check for occlusion as the ball crosses the post. The dedicated replay and full run should show different camera angles.
