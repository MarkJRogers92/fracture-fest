# Fracture Fest 1.37 — Three new rides

1.37 adds three Arcade rides that unlock with Arcade stars: a kids' wagon, an office chair and a hospital gurney. Existing rides, records, ghosts and save keys are unchanged.

## The rides

All three are procedural, like the wheelchair: tubes, rounded boxes and PBR materials built in `src/36-vehicles.js`, with no new asset files. Each rides the shared cart body with its own colliders, seat pose, rider offset and handling numbers.

| Ride | Stars | Feel | Handling (`speed`, `steer`, `yaw`, `grip`, `angularDamping`, `huckSpin`) | Extra |
| --- | --- | --- | --- | --- |
| Kids' wagon (`wagon`) | 4 | low, twitchy, grippy; the rider sits knees-up holding the handle | 0.96, 1.35, 1.4, 3, 0.06, 2.5 | the handle swings into turns |
| Office chair (`chair`) | 8 | fast and slidey; the seat swivels after turns | 1.1, 1.5, 1.6, none, 0.03, 3.5 | `huckYaw: 6` adds a flat spin on a perfect bail |
| Hospital gurney (`gurney`) | 12 | heavy, slow to turn; the rider lies feet first | 0.92, 0.7, 0.9, 5, 0.25, 1.5 | `huckLiftScale: 1.25` scales the bail lift |

- The office chair carries most of its collider mass low in the base (a 9 kg disc at 0.1 m), so it rides the Civic Center Steps instead of toppling at the first step.
- The gurney's surface is named "Hospital gurney", not "Gurney". "Gurney" is the Mercy Ramp prop that a challenge and a Career goal look for, and the rider's own ride must not clear them.
- On the Steps, from the same perfect bail, the gurney's first flight measures about 23.4 m against the cart's 22.3 m, despite its lower top speed.

## Plumbing

- **Ride fields.** Each ride now has:
  - `label`: the button text ("Cart", "Wheelchair", "Wagon", "Office chair", "Gurney")
  - `noun`: the word in the launch and bail hints
  - `tagline`: the line under the title
  - `wheels`: a list of `{ obj, r }`. `onWheelPhase` rolls every ride's wheels with it, instead of a wheelchair-only branch.
  - `stars` and `arcadeOnly`: used for locking.
- **Locks.** `Vehicles.locked(id, stars, safety)` returns `false`, `'stars'` or `'safety'`. `chooseRide` uses it, so every path (boot, buttons, Career and tutorial hand-backs) falls back to the cart:
  - A stored ride that is still locked boots on the cart.
  - Entering Safety Trials with a new ride switches to the cart, without overwriting the stored choice.
- **Picker.** `updateRidePicker()` runs from `chooseRide` and `updateCoursePicker`:
  - A locked ride shows `🔒 ★ n`, has a tooltip, and its screen-reader label says what unlocks it.
  - In Safety Trials the new rides are greyed out and labelled "Arcade only".
  - On desktop the five buttons fit on one row. On phones they sit in an even three-column grid, with the lock badge on its own line.
- **Paint.** `Unlocks.apply` repaints every ride's `userData.paint` (`frame`, `accent`). In stock paint, each ride keeps its own colours (`stock`).
- **Unlock line.** `Unlocks.rewards()` lists the rides, so the report's "Unlocked" line names them.
- **Bail.** `huckYaw` and `huckLiftScale` sit next to `huckSpin` in the bail code in `src/60-game.js`.
- **Ghost.** The ghost still draws its generic wireframe box for every ride.

## Tests

- New `tools/tests/rides.js`:
  - fresh-save locks and star costs
  - stored-ride fallback
  - pick and persist
  - Safety switch and Arcade-only labels
  - 15 runs (three rides × five Arcade courses) that all reach the report and register the ride's own surface
  - the office chair's flat spin at release (about 5.8 rad/s)
  - the gurney's first flight going further than the cart's

  Set `FF_RIDES=wagon` (comma list) to run fewer rides.
- `set-dressing.js` carries its saved layout across the reload, instead of racing Chromium's asynchronous storage write. It failed that way under three parallel jobs.
- Full suite: 34 tests, all passing.
