# Fracture Fest 1.20 — changelog

1.20 makes Suds City Car Wash a proper final stage for Safety Trials, and puts three animated Meshy fans in each crowd's front row.

## 1. The Car Wash in Safety Trials

### What was wrong

Probe runs on 1.19 showed two problems:
- **Doing nothing won.** With no input the rider earned Gold or Silver. The foam pit (hardness 0.28, cubes 0.18) was softer than the crash mat (0.55), so the mat meant nothing, and any launch that reached the pit was safe.
- **The rider never flew.** The kicker tips the rider out at the lip, but they stayed nestled in the cart through the flight. Contact with the cart kept `Aerial.airborne()` false, so the brace ring and air steering never appeared, and every brace was graded *None*.

The tip also said to brake on the in-run. Holding the brake stopped the cart on the in-run and failed the stage.

### What changed

- **The rider flies clear** (`src/60-game.js` `releaseRider`). When the Car Wash kicker releases the rider in Safety (`safetyLaunch: true` on the course, no bail), they get a small pop (+1.6 m/s up, +0.8 m/s forward) and ignore the cart for 1.6 s instead of 0.45 s. The flight is now the rider's own, with the ring, the NOW! window and air steering.
- **A firmer pit in Safety** (`src/23-carwash.js`, `SafetyMat.surface`). Surfaces can carry a `safetyHard` that replaces `hard` in Safety Trials: foam pit 0.8, foam cubes 0.6, pit padding 0.85. Arcade is unchanged.
- **The mat lies in the pit** (`src/56d-safety-mat.js`). Its lanes run along the pit: the front (z 10.4), the middle (12.6) and the back (14.8), with ±0.25 m along the run and ±1.2 m across it, so you also steer. Charge sets the distance: low charge reaches the front, about half charge the back, and full charge overshoots into the brush tunnel. The aim hint reads *Crash mat at the front of the pit*, *mid-pit* or *at the back of the pit*. The stage card tip is now *Charge sets how far into the pit you fly. The foam is firm today: land on the mat.*
- **Foam cubes clear off the mat.** The pit's cubes are flagged `matClear`. When the world is built, any cube inside the mat's footprint (plus 0.35 m) gets no body and is hidden. For this to work, `startRun` now places the checkpoint marker and commits the mat (`SafetyMat.next()`) **before** `buildPhysics()`. Before 1.20 the later `placeCheckpointMarker()` call would have replaced a committed mat. That ordering is now fixed.

### Balance

Probe runs on the Car Wash (three lanes, four charges):
- no input: mostly fails, sometimes Bronze or Silver;
- a late brace with no steering: mixed Gold, Silver and Bronze;
- aiming, steering and a late brace: mostly bullseye or mat landings, and mostly Gold.

That matches the Freight Yard pattern from 1.19.

## 2. Meshy fans in the crowd (`src/59d2-fans.js`, `src/59d-crowd.js`)

Three new rigged Meshy characters, each about 5,000 triangles:

| File | Fan | Clips (Meshy action ids) |
| --- | --- | --- |
| `assets/fan-a.glb` | young man, red hoodie, backwards cap | idle 0, cheer 303, ooh 391 (head hold) |
| `assets/fan-b.glb` | woman, yellow rain jacket, cargo trousers | idle 11, cheer 298, ooh 391 |
| `assets/fan-c.glb` | older man, cardigan, moustache | idle 12, cheer 403 (fist pump), ooh 404 (step back) |

- **Packing:** the same Python packer as the medic (clips resampled to 15 fps, constant tracks reduced to one key, tangents dropped), with a 384 px JPEG texture. The three files are 1.2 MB together. The build embeds them as `meshy-fan-a-glb` to `meshy-fan-c-glb`; the HTML is now 9.9 MB.
- **Loading:** `Fans` unpacks all three when the page is idle. `Fans.ready` is true only once all three have loaded (or failed), so a crowd never fills with copies of one fan.
- **Placement:** each spectator now records its row. Once the fans are ready, the first time a course's crowd updates, `addFans` picks front-row spots nearest `lip + 7` (or the course's `fanFocus`), at least 2.2 m apart: 9 fans, or 4 on the performance setting. Each spot gets a `SkeletonUtils.clone` of a fan, cycling through the three kinds. The block figure on that spot is hidden with a zero matrix.
- **Behaviour:** fans turn to the action like the rest of the crowd and dodge an incoming rider. Each new crowd mood plays the matching clip once (`cheer` or `ooh`), then the fan crossfades back to idle. During high hype, rowdy fans cheer now and then. Fans keep their own clock, because the sim clock stands still on the title screen. Reduced motion keeps them on idle.

## Tests

- New `tools/tests/carwash-fans.js` checks:
  - the plaza has at least three fans of all three kinds, idle at first;
  - most fans cheer on a cheer and ooh on an ooh, and settle back to idle;
  - the Car Wash mat lanes lie in the pit with the right hint names;
  - no foam cube sits on the mat;
  - the rider is airborne after the kicker, a late brace is graded, and the landing is graded against the mat.
- `tools/tests/set-dressing.js`: the wait before its reload check is now 1.5 s instead of 0.5 s. Under a parallel suite run, the old wait sometimes reloaded before Chromium had stored the layout. The test passes when run alone.

All 20 suites pass.
