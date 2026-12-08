# Fracture Fest 1.4 — handoff

This builds on 1.3 (see `HANDOFF-1.3.md`). Run `npm ci` then `./build.sh`, and serve with `python3 -m http.server 8038 --bind 127.0.0.1`. The built `index.html` still works offline on its own. Before changing anything I confirmed that a clean build reproduced the shipped 1.3 `index.html` byte for byte.

This pass adds a fourth course, air tricks and a live ghost race.

## 1. Skyline Parkade (`src/22-garage.js`, new)

A rooftop car park, 4.8 m up, with three lanes split by jersey barriers and crash cushions:

| Lane | x | Where it goes |
| --- | --- | --- |
| **EXPRESS** (middle) | 0 | A kicker at the roof edge throws you over a pit of parked cars toward the lot, the parked rows and the airport shuttle bus. |
| **LEVEL 4** (screen left, +x) | +5.7 | The ramp down through six concrete pillars. |
| **EXIT** (screen right, −x) | −5.7 | The slow ramp with three speed bumps, ending at a foam wall. Safety Trials use this lane. |

- **New surfaces** (`GAR_SURF`): roof deck, ramp, floor, kicker, concrete pillar, parapet, speed bump, foam barrier, crash cushion, traffic drum, pay booth, parked car (metal), windshield, shuttle bus (metal).
- **Car alarms and horn:** every parked car carries a `car` record. Hitting one blinks its lights for 5 s, plays an alarm and adds it to `RUN.alarms`. The bus honks.
- **Course hooks:** the descriptor adds optional `reset`, `update` and `onHit(surf, speed, point)` hooks. `60-game.js` calls them from `startRun`, the frame loop, `onImpact` and cart clangs. Other courses don't define them.

### Riding the ramps (`rideRamps: true`)

On this course the rider stays in the cart down the ramps, unlike the stair courses where leaving the start height ends the ride. In `60-game.js`:

- **`cartOnGround()`:** steering and braking work wherever the cart is within 0.35 m of `groundAt`, not only at start height.
- **Rider release:** happens on a fast drop (vy < −5.5), on a tilt past 0.85 measured against the ground normal (`cartUpright()`), or on a cart impact above `2200 × surf.jolt`. `jolt` lets ramps, bumps and the deck absorb landing spikes without throwing the rider.
- **`alignOnRamp(h)`:** past the lip, with no steering held, this bleeds sideways speed and turns the nose into the direction of travel, so an aimed cart doesn't drift into the parapet.
- **Braking:** the brake now scales vertical velocity too. Before, it pushed the cart into the slope.
- **Parking:** if the cart stops past the lip for 1 s, the run ends with **PARKED IT**.
- **Rolling timeout:** 12 s on this course (7 s on the others).
- **`RUN.releaseCause`:** records why the rider left the cart (`bail`, `falling`, `tipped:<cos>`, `timeout` or `impact:<surface>:<force>`). The harness returns it as `why`.

### Safety stage and challenges

- **Safety stage 4** (`56-safety.js`): checkpoint z = 13 inside the EXIT lane. Stages can now set a lane centre with `x`, and `furthestZ` only counts inside that lane. Skatepark now unlocks it. The circuit milestones cover all four stages.
- **Challenges:** Next Stop (hit the shuttle), Load Bearing (3 pillar hits, from the new `RUN.hits` counter), Neighbourhood Watch (2 different car alarms).
- **Contracts:** Valet Service, Express Delivery, Pillar Pirouette.

**Harness results:**

| Run | Result |
| --- | --- |
| Safety, braked EXIT lane (charge 0.6, yaw −0.32, brake from 1.3 s) | Gold to Bronze |
| Safety, no brake | Ejected on the ramp, as intended |
| Arcade, EXPRESS with a forward lean at full charge | Reaches the bus |
| Arcade, LEVEL 4 (yaw 0.32) | 2–3 pillar hits |
| Arcade, EXPRESS at charge 0.85 | Two car alarms |

## 2. Air tricks (`src/59b-tricks.js`, new; Crash Arcade only)

While `Aerial.read().airborne`, the averaged chest and pelvis angular velocity is integrated about three axes taken from the launch heading:

- pitch (flips), with the sign telling front from back
- roll (barrel rolls)
- world up (flat spins)

**Landing:** a jump counts when the rider has been airborne at least 0.35 s and then stays grounded for 0.12 s. Each full turn, within 0.4 rad of slack, scores.

**Scoring:**
- Base points: flip 650, roll 500, spin 300.
- Each kind is multiplied by n × (1 + 0.5(n − 1)) for n turns.
- Each extra kind of trick adds ×0.25.
- The total is then multiplied by the combo multiplier.
- Trick turns feed `RUN.chain`, so tricks raise the combo for the crash that follows.

**Feedback:** a cyan HUD card, a pop, world text and a chime. `RUN.tricks` records each trick, and the report adds an **AIR TRICKS** section.

**New contracts:** Civic Gymnastics (plaza, land a flip), Crate Roll (dock, barrel roll and a box), Bowl Flip (skatepark, any trick and flail).

**Tuning notes:** a perfect bail already throws the rider into a pitch spin, so flips come fairly easily, and the air lean (W/S) is the main way to steer for them. Spins of 720° and up mostly come from chaotic tumbles. If tricks feel too free, lower `SLACK` or raise `MIN_AIR`.

## 3. Live ghost race (`src/57b-ghost.js`, `60-game.js`)

- **Recording:** each ghost now also records `RUN.score` at every frame (`scores`, Arcade only). The entry build string is `'1.4'`. `FORMAT` is unchanged, so 1.3 ghosts still load. They have no timeline and show only `GHOST BEST n`.
- **`Ghost.pace()`:** returns `{ now, final, t }`.
- **HUD:** `#ghostline` under the score shows `GHOST BEST n`, `▲ n AHEAD OF GHOST` (green), `▼ n BEHIND GHOST` (red) or `GHOST BEATEN · +n`.
- **Report:** the Arcade report says how far you beat the ghost or fell short.

## Debug and harness

- **`FF.Tricks`:** now exposed alongside the other debug objects.
- **`runOnce` options:** adds `steerSeconds`, `brake` and `brakeAt`.
- **`runOnce` results:** add `medal`, `burden`, `reached`, `parked`, `why` and `tricks`.

## Ideas for next time

- Show a live "pending trick" readout in the air panel while the rider is rotating (`Tricks.pending()` already exists).
- Run a wheelchair balance pass on the parkade ramps.
- A Safety-mode ghost timeline (condition % over time).
