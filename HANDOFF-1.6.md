# Fracture Fest 1.6 — handoff

This builds on 1.5 (see `HANDOFF-1.5.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Score variance tuning (`src/50-injury.js`)

`SCORE_TUNE = { comboCap: 8, fatigueStep: 0.15, fatigueFloor: 0.5 }`.

- **Per-part fatigue.** `award()` multiplies each award by `partFatigue(n)`, where `n` counts awards to that body part this run (`RUN.partAwards`). The factor is `max(0.5, 1 - 0.15(n-1))`.
- **Combo cap.** The combo multiplier stops at 8×.
- **Effect.** On the plaza (charge 0.9, perfect bail) the coefficient of variation fell from 0.74 to 0.33. The median stayed about 28k.

## 2. Landing styles (`src/59b-tricks.js`)

On the first grounded frame after a jump, `touchdown()` finds the lowest body part. For the chest, it reads the forward vector to tell a belly landing from a back landing. That style multiplies the jump's trick points:

| Part | Style | Multiplier |
| --- | --- | --- |
| head | Skull Landing | 1.5 |
| feet | Stuck It | 1.35 |
| belly | Belly Flop | 1.3 |
| pelvis | Tailbone Touchdown | 1.25 |
| arms | FOOSH | 1.25 |
| thigh, shin | Knee Drop | 1.2 |
| back | Flat On Your Back | 1.2 |

Trick scaling changed to `n*(1+0.25(n-1))`, and chain gain is capped at 4 turns, because Moon Day runs were scoring too much. `RUN.tricks` entries carry `landing`, and the report shows it.

## 3. Daily Shift (`src/55b-daily.js`, new)

- **Plan.** A date-seeded RNG picks a course, one or two mutators and a target. The target is `BASE_TARGET[course]` scaled by the mutators. Unlockable mutators are never picked.
- **Starting a run.** `Daily.begin()` calls `Mutators.force()`, which overrides the chip selection for that run. Picking a course from the menu calls `Daily.end()`.
- **Storage.** The streak and the best score per day are stored in `ff-daily-v1`. A streak survives if you met yesterday's target.
- **UI.** The card at the top of the course menu (`Daily.previewHTML()`), a "Daily shift ·" prefix on the HUD, and a report block (`Daily.finish(score)`).

## 4. Unlocks (`src/55c-unlocks.js`, new)

- **Stars.** `Unlocks.stars()` counts unique challenge clears across all record keys, plus `Contracts.clearedCount()`, plus `Daily.metCount()`.
- **Paints.** Stored in `ff-paint-v1`. They recolor `cartGroup.userData.paint` (`30-rider.js`) and `chair.userData.paint` (`36-vehicles.js`). Locked swatches are disabled.
- **Big Head.** A mutator with `unlock: 5`. It scales the physics head ball (`Mutators.headScale()` in `40-physics.js`), the Meshy head bone and the classic head mesh.
- **Report.** Newly unlocked items show on the report.

## 5. Moving car on the Parkade (`src/22-garage.js`)

- **The car.** A kinematic prop `lot-car` runs a stadium loop through `carPose(s)`: lanes at z 23.6 and 33.4, half-length 15, turn radius 4.9, 7.5 m/s. It is timed to cross x = 0 three seconds after launch (`MEET`).
- **Engine support.** `addProp` takes a `kinematic` flag, and `40-physics.js` builds those props as `kinematicPositionBased`. Courses can define `step(h)`, which `physicsStep` calls before each world step.
- **Hits.** The surface is `Moving car` (`moving: true`). A hit plays the horn and pops "BEEP BEEP!".
- **Contracts.** The new Parkade contracts are Jaywalker and Stick the Landing.
- **Removed.** The old parked car at (14.8, 26.9) is gone.

## 6. Suds City Car Wash (`src/23-carwash.js`, new; course 5)

- **Layout.** A deck at y 6 runs into a quartic in-run (`washRunY`). The in-run is gentle over the brow and bends harder at the bottom, so fast carts stay on it. It ends in a kicker at z 0, lip height 2.2.
- **Beyond the kicker:**
  - Foam pit, z 9–16.5, with dynamic foam cubes.
  - Open-top tunnel, z 18.5–32, with a low-friction wet floor.
  - Five kinematic brushes, rotated in `CarWash.step()`.
  - The customer's car at z 36.5.
- **Ramp-course logic in `60-game.js`.** For `rideRamps` courses:
  - `canHuck` measures from `groundAt` instead of `start.y`.
  - The huck strip follows the slope.
  - The falling release uses `rampDrop()`: more than 0.6 m above the ground and dropping faster than the slope explains.
- **Content:**
  - Challenges: Bubble Bath, Full Service and Tip Jar.
  - Contracts: Rinse Cycle, Hot Wax and Soft Landing.
  - Safety stage 5 (checkpoint z 9.4, the foam pit). It unlocks from a Parkade medal.
  - Daily base target: 17k.
- **Dressing (art only):**
  - Street, grass verges and puddles.
  - Bunting, the pole sign and the storefronts.
  - The tube man, waved by the course `update` hook.

## 7. Visual pass

- **Title menu.**
  - The start button is sticky at the bottom of the title column, so it stays visible at 720p and on phones.
  - The title is smaller on short screens.
  - `#title` lost its bottom padding, because sticky elements respect it.
- **Garage lights.** Headlights and taillights are dimmer (alarm blink 1.1, lot-car lights 0.2/0.14), so bloom no longer smears them.
- **Car wash.** The in-run material is darker and rougher, so it no longer blows out.
- **Phone layout:**
  - The feed cards sit below the combo pill.
  - The flight hint clears the touch arrows.
  - On phone landscape the hint drops to the bottom between the controls.

## Harness numbers (car wash)

| Run | Result |
| --- | --- |
| Arcade, charge 0.6–1.0, perfect bail | 9k–50k. Landings spread across the apron, foam pit, wet floor and brushes. |
| Wheelchair, charge 0.8, perfect bail | 50k |
| Safety, braked at z −12 | Passes the checkpoint and stops at z 20 |

## Regression

All five courses ran clean in Arcade for both rides, and in Safety Trials with the stages unlocked. The browser console showed no errors.
