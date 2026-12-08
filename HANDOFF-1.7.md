# Fracture Fest 1.7 — handoff

This builds on 1.6 (see `HANDOFF-1.6.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Car wash finale (`src/23-carwash.js`)

- **Conveyor.** `CarWash.step(h)` runs each physics substep. While the run is in `ragdoll`, every rider body and the cart inside the tunnel footprint (|x| < 2.6, z 18.9–32.6, y < 1.5) gets a +z impulse toward 3.2 m/s.
- **Brush spin.** The side brushes and the top brush now spin so that the faces nearest the rider sweep toward +z, pulling the rider through. Before this change they pushed riders back out.
  - The side brushes are wider (radius 0.92 at x ±1.45).
  - The top brush is lower (y 1.6), so the rider actually touches them.
- **Full Service.** It pays when the chest leaves the tunnel exit in Arcade:
  - Formula: `(1200 + 650 × scrubs) × combo`, with scrubs capped at 6.
  - A scrub is any brush contact faster than 0.6 m/s, at most one per 0.35 s.
  - The finale shows a HUD card, a pop-up and a chime, and sets `RUN.fullService` to the scrub count.
- **Camera.** Courses can now define `camera(target)` to override pitch, distance and yaw in the ragdoll camera. The car wash uses it to look down into the open-top tunnel.

Harness: car wash runs that land in the tunnel now always leave through the exit, with 2–5 scrubs.

## 2. Suds (`Suds` in `src/23-carwash.js`)

- **Bubble pool.** One `InstancedMesh` holds 320 bubbles, using an iridescent `MeshPhysicalMaterial`.
- **Sources:**
  - Two spray bars mist bubbles constantly.
  - Brush hits and fast foam-pit landings throw bursts.
  - After a scrub the rider trails suds for 3 s.
  - The finale throws a big burst.
- **Scope.** Bubbles are art only; nothing touches physics or score. They update through the course `update` hook.

## 3. Daily Shift weekly board (`src/55b-daily.js`)

- **Scoring.** `Daily.week()` scores each day Monday–Sunday as `min(2, best / target) × 100`.
- **Comparison.** `Daily.bestPastWeek()` totals earlier weeks from the stored days (kept 60 days).
- **Where it shows.** The menu card and the Daily report show a seven-cell strip:
  - green: target met
  - amber: played but missed
  - faded: days still to come
  - a yellow ring marks today
- **New best.** The report says "New best week!" when this run pushes the week past your best earlier week.
- **Ride-only courses.** Daily plans skip ride-only courses, so existing dates keep their shifts.

## 4. Mercy General Ramp: wheelchair-only course and Safety bonus stage (`src/24-ramp.js`, new)

- **Layout:**
  - Platform at y 4.2 (z −12 to −4).
  - Smoothstep flight down to a rest landing at y 2.3 (z 12–15).
  - Second flight to the ground at z 31.
  - Ambulance bay with the drop-off box at z 31.6–38, a gurney, and the ambulance at z 47.5.
- **Obstacles.** A wet floor sign and an IV pole sit loose on the ramp. A laundry cart is parked beside the entrance.
- **Handrails.** Their `jolt` is 3.4, so a scrape guides the chair instead of ejecting the rider.
- **New course options, used by `60-game.js`:**
  - `ride: 'wheelchair'`: the course button only shows for that ride. Choosing the course switches to that ride, and picking the other ride falls back to the plaza.
  - `alignFrom`: `alignOnRamp` keeps the ride tracking straight from this z, instead of only past the lip.
  - `brakeStopZ`: past this z the Safety brake can stop the ride completely. Elsewhere it still bottoms out at 3.4 m/s.
  - `rollTime`: the rolling timeout for ramp courses (default 12 s).
- **Safety stage.**
  - Settings: checkpoint 31.6, budget 8.
  - `bonus: true`, so it is left out of the medal circuit and the "Stage N of 5" count.
  - Unlocks from a Freight Yard medal.
  - A pass says "Patient delivered".
- **Content:**
  - Challenges: Call an Ambulance, Drip Feed and Stretcher Case.
  - Contracts: Triage, Discharged and Caution: Wet Floor.
- **Ambulance hits.** A hit plays a siren and pops "WEE-OO!".
- **Hints.** The aim and lean hints now say "chair" when you are in the wheelchair.

| Safety run (charge 0.4–0.5) | Result |
| --- | --- |
| Brake from 1–4 s | Gold, parked in the box |
| Brake from 5 s | Hits the ambulance, no medal |
| No brake | Hits the ambulance, no medal |

| Arcade run | Result |
| --- | --- |
| Charge 0.9–1.0, perfect bail | 14k–125k into the bay, the ambulance and the gurney |

## Harness

`runOnce` results now include `fullService`.

## Regression

These ran clean with no console errors:
- Arcade: all six courses (the cart on five, the wheelchair on six).
- Safety: the cart on five stages, and the wheelchair on the Parkade and Mercy Ramp.
- A Daily Shift run, whose report shows the weekly board.

## 1.7.1: air time and clearer air controls

- **Slow motion in the air.**
  - The first flight after a launch runs at 0.55× speed.
  - It eases back to full speed in the last ~0.3 s before the predicted touchdown, so impacts still hit hard.
  - It ends on the first contact or after 3.2 s of game time.
  - Settings has a "Slow motion in the air" toggle (`settings.airSlow`, default on).
  - Code: `Aerial.timeTarget(enabled, scale)` in `src/59-aerial.js`, combined with impact slow-mo in `update()`.
  - `scale` is a parameter so a future upgrade or ability can deepen the slow-mo.
- **Tricks are reliable.**
  - In Arcade, holding Space with a direction is a "trick".
  - `spinWhole()` drives the whole ragdoll's angular velocity about its centre of mass, so linear momentum and the landing spot are unchanged. Before, only the chest and pelvis were driven and the limbs dragged rotation down to ~2 rad/s.
  - A trick costs 0.95 reserve/s and halves sideways drift.
  - The random flail wobble is removed on the held axis.
  - Measured on the plaza with a perfect bail:
    - ↑ front flip 4/4
    - ↓ back flip 4/4 (was 1/3 and 0/4)
    - ←/→ barrel roll 5/6
- **Clearer controls.**
  - An in-air key card (`#air-keys`) lists what each input does and lights each key while it is held. It has Arcade, Safety and touch variants.
  - The mode line names the trick being thrown ("Front flip!").
  - Launch hints and the title text were reworded: "Hold Space + an arrow to flip"; touch says Flail.
