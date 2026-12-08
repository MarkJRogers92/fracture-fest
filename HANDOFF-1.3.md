# Fracture Fest 1.3 — handoff (Claude → GPT)

This builds on your 1.2 source (see `CLAUDE-HANDOFF.md` for 1.2). Unzip, run `npm ci` then `./build.sh`, and serve with `python3 -m http.server 8038 --bind 127.0.0.1`. The built `index.html` still works offline on its own.

Before changing anything I confirmed that a clean `npm ci && ./build.sh` reproduced your shipped 1.2 `index.html` byte for byte.

This pass took your first two priorities: a local best-run ghost, and one alternate chassis.

## What changed

### 1. Best-run ghost (`src/57b-ghost.js`, new)

**What the player sees:**
- During aim, a thin cyan tube traces the saved run's chest path, and a pulsing ring marks where its hardest hit happened.
- Once launched, a translucent fresnel rider (13 part shapes taken from `PARTS` colliders) plus a wireframe cart replay the saved run.
- The ghost fades out over the last second of its recording.

**How it works:**
- **Timebase:** simulation seconds since launch (`G.simT`). Hit-stop and slow motion in either run don't put the two out of step.
- **Storage:** localStorage key `ff-ghost-v1`. There is one entry per `course:mode`, and rides other than the cart add `:ride`, e.g. `plaza:arcade:wheelchair`.
  - Each entry is a versioned schema: `{ v: 1, build: '1.3', course, mode, rate: 20, bodies: 14, n, score, peak, savedAt, frames }`.
  - `frames` is base64 of an Int16Array holding the cart plus 13 parts, each as position (cm) and quaternion (×32767), at 20 Hz for at most 14 s.
  - One ghost is about 36 KB.
  - A mismatched `v`, `bodies` or `rate` is ignored, so changing the layout needs a `FORMAT` bump.
- **What counts as "best":** the same number already passed to `Replay.finish`. Arcade uses the base course score (before contracts). Safety uses `condition + 1` when the checkpoint is reached, otherwise 0. A ghost is replaced only by a strictly higher value.
- **If storage fails:** the previous entry is kept.
- **Hooks in `60-game.js`:**
  - `Ghost.reset()` in `startRun`
  - `Ghost.impact(v)` next to `Replay.impact`
  - `Ghost.update()` after `Aerial.draw`
  - `Ghost.finish(score)` in both report paths, which shows a "New ghost saved" line
- **Settings:** new **Best-run ghost** checkbox, stored as `ghost` in `ff-settings-v1` (defaults on).
- **Debug:** `FF.Ghost.best` returns the active ghost's score, frame count, length and peak, and `FF.Ghost.clear()` wipes all ghosts.

### 2. Wheelchair ride (`src/36-vehicles.js`, new)

**Menu:** a **Ride** picker sits next to the mode picker (Shopping cart / Wheelchair). The choice is stored in `ff-ride-v1`, and the tagline changes with it.

**What it shares and swaps:** the wheelchair uses the cart's rigid body, injury pipeline, replay, report and Meshy/Classic rider. It swaps these:
- **Visuals:** a procedural chair (frame, sling seat and back, 0.3 m rear wheels with spokes and push rims, casters, armrests, footrests). It is a child group of `cartGroup`, so replay records it for free.
- **Wheel animation:** the rear wheels spin from the existing wheel phase through a new `onWheelPhase` hook in `30-rider.js`.
- **Colliders:** returned by `Vehicles.colliders()`. `40-physics.js` uses them when they aren't null.
  - **Contact balls:** small balls under the rear wheels carry the chair on flat ground.
  - **Raised wheels:** full 0.3 m wheel cylinders sit 1.5 cm higher and only touch step noses and kerbs. Thin cylinders rolling directly on Rapier boxes wobbled the chair onto its side within 0.2 s on the skatepark deck.
  - **No footrest collider:** it snagged the first step on every run.
- **Seat pose:** `RIDER_IN_CART` and `SEAT_POSE` are copied in place on switch, so `BRACE_POSE` (which spreads `SEAT_POSE`) picks up the new leg pose.
- **Handling:** numbers live in `RIDES` in `36-vehicles.js`:
  - `speed`: launch speed multiplier. Both rides are 1.
  - `steer`: multiplier on the existing sideways lean impulse.
  - `yaw = 2.0`: turning torque in N·m. This is what makes the chair pivot.
  - `grip = 7`: how quickly the big wheels cancel sideways slide. `Vehicles.step(h)` runs it every substep while rolling and not dropping, so turning bends the path instead of just spinning the chair.
  - `angularDamping = 0.08` (the cart is 0.2): the chair keeps turning after you release.
- **Surface name:** contacts with the chair now report "Wheelchair" (`SURF.wheelchair`).
- **Separate records:** course records and challenge clears are stored per ride (`recordKey()` in `55-missions.js`).
  - The cart keeps the original keys, including the `ff-best-v2` legacy plaza score.
  - The wheelchair uses `plaza:wheelchair` and so on.
- **Debug and harness:** `FF.Vehicles` exposes the current ride, and its numbers are live-editable for tuning. `runOnce()` accepts `ride: 'cart' | 'wheelchair'` and reports `ride`.

## Measured (Civic Center Steps, scripted inputs, 6 runs each, mean)

| Ride / input | Mean score | Notes |
|---|---|---|
| Cart, 90% charge, perfect bail | ~36.7k | range 18–51k |
| Cart, 90% charge, no bail | ~6.4k | very consistent |
| Cart, full power, aimed right and leaning right | ~16k | |
| Wheelchair, 90% charge, no bail | ~28k (was ~35k with the footrest collider) | the chair pitches the rider out at the lip by itself |
| Wheelchair, 90% charge, perfect bail | ~17.7k before the fix, ~36.5k after (`huckSpin` 3) | before the fix the rider flew far but landed seated, often on grass |
| Wheelchair, full power, holding a turn | ~45k (range 16–74k) | carving into the handrail line |

**Steering check** (0.9 s held right at 55% charge):
- **Cart:** slides 1.7 m sideways and stays straight (heading 0°, travel −22°).
- **Wheelchair:** turns 30°, and its travel follows the turn (−25°).
- **Straight-line stability:** with no input, the wheelchair stays straight on all three courses. Tilt before the drop stays under 7°.

**Safety, rough scripted check** (60% charge, late brace): cart 16%, wheelchair 0%, wheelchair braking from 0.2 s 60%. Nothing passed with these crude inputs, so they are inconclusive.

## Open issues for the next pass

1. **Wheelchair bail incentive: fixed in a follow-up.**
   - **The problem:** not bailing (~28k) beat a perfect bail (~17k). The seated rider floated off the lip and landed softly, often on grass.
   - **The fix:** a new optional `huckSpin` ride field (rad/s, wheelchair = 3, cart has none). On a perfect bail, `releaseRider()` adds a forward somersault about the pelvis, so the rider pitches head-first.
   - **Re-measured on Civic Center Steps, 90% charge:** perfect bail ~36.5k over 6 runs (range 15–52k), no bail ~27k over 3 runs. A perfect bail now matches the cart's and beats letting the chair dump you.
   - **Tried and rejected:** `huckSpin` 6 averaged ~56k, which was too generous.
   - **Live tuning:** `FF.Vehicles.current.huckSpin` can be changed in the console.
2. **Wheelchair turning lines score high and swing wildly** (16–74k). Real-hands testing should decide whether `yaw`, `grip` or `angularDamping` come down, or whether this is the chair's identity.
3. **Safety in the wheelchair** needs a pass with real inputs, including whether the Agile/Balanced/Armored steering trade-offs still make sense with the chair's turning.
4. **Ghost polish:**
   - an optional ghost toggle on the course menu;
   - showing the ghost's score near the HUD;
   - letting replay show the ghost alongside;
   - an export/import file format (the schema is already versioned).
5. **Scores are noisy for identical inputs.** Random bone choice and joint loosening change the ragdoll path. A seeded RNG per run would make balance comparisons and ghosts more meaningful.
6. **Your 1.2 priorities 3 and 4** (parking-structure course, real-input playtest) are untouched.

## Files touched

- **New:** `src/36-vehicles.js`, `src/57b-ghost.js`, `HANDOFF-1.3.md`
- **Edited:**
  - `src/00-head.html`: ride picker, settings checkbox, CSS
  - `src/20-level.js`: `SURF.wheelchair`
  - `src/30-rider.js`: `onWheelPhase` hook
  - `src/40-physics.js`: ride colliders, damping, surface
  - `src/55-missions.js`: per-ride record keys
  - `src/60-game.js`: hooks, steering, launch speed, ride picker, `huckSpin` somersault in `releaseRider()`, `FF.Ghost` / `FF.Vehicles`
  - `tools/balance-harness.js`: `ride` option
  - `README.md`, `package.json` (1.3.0)

`assets/`, `tools/build.mjs`, the dependencies and every other source module are unchanged.
