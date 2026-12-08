# Fracture Fest 1.5 — handoff

This builds on 1.4 (see `HANDOFF-1.4.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Arcade mutators (`src/37-mutators.js`, new)

`Mutators` holds the toggles, saved in localStorage key `ff-mutators-v1` (an array of ids):

| id | Name | Effect | Hook |
| --- | --- | --- | --- |
| `moon` | Moon Day | gravity × 0.42 | `buildPhysics` world gravity; `Aerial.predict` uses `Mutators.gravity()` instead of a hard-coded 9.81 |
| `rocket` | Rocket Cart | launch speed × 1.4 | `launch()` |
| `bouncy` | Bouncy Castle | rider restitution 0.62, combine rule Max | rider colliders in `buildPhysics` |
| `glass` | Glass Bones | impact speed × 1.3 | `onImpact` (`v = dv * surf.hard * Mutators.hit()`) |

**Scope:**
- **Safety Trials:** `Mutators.active()` returns `[]` in Safety Trials, so every hook is neutral there, and the chips are hidden.
- **When settings apply:** gravity and bounce are read when the world is rebuilt. That happens at `startRun` and whenever a chip is toggled.

**Records:**
- `recordKey()` in `55-missions.js` and `Ghost`'s key both append `Mutators.suffix()`, e.g. `plaza+moon+glass` or `garage:wheelchair:arcade+rocket`.
- Each combination therefore has its own best score, challenge clears and ghost.
- Stunt contract clears are shared across combinations.

**UI:**
- Chips under the course picker (`#mutator-picker`).
- The HUD course label shows the active mutators.
- The report adds a purple tag under the course name.
- The menu's "Best" line names the combination.

## 2. Live trick readout

- **`Tricks.pending()`:** returns the tricks completed so far in the current jump. Before the first full turn, once the rider is 35% of the way round, it returns the dominant axis with a percentage (`FLIP 70%`).
- **HUD:** shows it in `#trickline` under the score.

## 3. Other changes

- **Ghost recording length:** the cap is 22 s, up from 14 s, because Moon Day runs last longer. The frame format is unchanged.
- **Harness:** `runOnce` takes `mutators: ['moon', ...]`. Results include `mutators`.
- **Wheelchair on the Parkade:**

| Run | Result |
| --- | --- |
| Safety, braked EXIT lane | Gold |
| Arcade, unbraked EXIT lane | Tips over on the ramp, by design |
| Arcade, LEVEL 4 lane | Reaches the pillars |
| Arcade, EXPRESS lane | Reaches the parked cars |

## Harness numbers (plaza, charge 0.9, perfect bail)

| Mutators | Scores |
| --- | --- |
| none | 14k, 101k (this course's variance) |
| moon | 34k, 113k, with up to 5× flips |
| rocket | 29k, 35k |
| bouncy | 49k, 112k |
| glass | 70k, 84k |
| all four on the Parkade | 29k, 181k |
