# Fracture Fest 1.38 — Rides with personality

1.38 gives the three star-unlocked rides (wagon, office chair, gurney) their own sounds, stunt contracts and a Career chapter. It also tidies how clip and postcard saving behaves inside the artifact viewer. Save keys are unchanged; the new contracts and Career contracts are additive.

## Saving clips and postcards in the viewer

Inside the Claude artifact viewer, files go through the viewer's `downloads` capability (already declared on the live artifact). `src/57-replay.js`:

- **Messages by error code.** `saveError(error, what)` maps `declined` → "Clip not saved", `rate_limited` → "Another save is waiting…", `host_unavailable` → "Open Fracture Fest in a browser…", `too_large` → "…try a shorter selection", anything else → "not available here".
- **No save buttons where saving is off.** When `claude.use('downloads')` resolves `null`, the page adds `ff-no-save` to `<html>`. CSS hides **Save clip** and **Postcard**, and `saveClip`/`savePostcard` (including the **C** key) return early. Opened as a plain file, the `<a download>` fallback is unchanged.

## Ride sounds

Nine new files in `assets/sfx/` (about 120 KB), made with ElevenLabs (sound effects v3, and v4 speech in the Quibble voice used by the injury lines). They were trimmed, loudness-matched and encoded mono 64 kbps.

| Ride | Rolling loop | Crash | Line (first fall of a run, with caption) |
| --- | --- | --- | --- |
| Wagon | `roll_wagon` tin tub rattle | `hit_wagon` | `vo_wagon` "Are we there yet?!" |
| Office chair | `roll_chair` caster whirr and squeak | `hit_chair` | `vo_chair` "This is NOT ergonomic!" |
| Gurney | `roll_gurney` frame and IV pole clatter | `hit_gurney` | `vo_gurney` "I said I was FINE!" |

- **Loops.** The loops were cut with a crossfaded wrap so they repeat without a click. `SFX.rideRoll(id, level, rate)` keeps one looping source for the current ride. The game's audio-bed update sets its level from cart speed (up to 0.55) and pitch (0.8–1.25, lower in slow motion), and `quietBeds()` stops it. Rides with a loop keep the synth rattle at 35% underneath. The cart and wheelchair are unchanged.
- **Crash.** `SFX.cartCrash` plays `hit_<ride>` when the ride has one, otherwise the cart's crash.
- **Line.** `SFX.fall()` plays the ride's line instead of the plain falling yell, once per run.

## Ride stunt contracts

In `src/55a-contracts.js`, `rideContract({ ride, ... })` prepends a "Ride the …" goal (met only on that ride).

| Contract | Course | Ride | Goals | Payout |
| --- | --- | --- | --- | --- |
| Swivel Shift | Civic Center Steps | office chair | perfect bail, land a flat spin on your feet | 1,800 |
| Recall Notice | Freight Yard | wagon | perfect sideways bail (steer as you bail), hit a cardboard box | 1,700 |
| Code Blue | Skyline Parkade | gurney | perfect bail, thrown 25 m before touchdown | 2,200 |

- **Picker.** The option reads `Code Blue · Gurney 🔒 ★ 12` while the ride is locked, and the brief adds "the gurney unlocks at ★ 12". Picking an open ride contract calls `chooseRide(ride)`.
- **Throw distance.** `RUN.throwDist` is new. It is the pelvis's horizontal travel from release to the first touchdown, tracked in the physics step.
- **Office chair spin.** `huckYaw` went from 6 to 8 rad/s. At 6 the spin died out before a full turn, so the chair never landed a flat spin. At 8, a perfect bail on the Steps lands a 360, usually on the rider's feet.
- **Design change: wagon goal.** The planned goal was "tip it over before the lip", but steering never tips the wagon before the lip (it always just drops off the lip). So Recall Notice uses a sideways perfect bail, which kicks the wagon over.
- **Code Blue target.** In testing, the gurney is thrown about 26 m at full charge and about 24 m just below it, so 25 m needs a full charge.

## Career Chapter 5: Outpatients

- Opens at 45 Career stars. The season is now 27 contracts and 81 stars.
- **Joyride** (wagon, Freight Yard): score 8,000 · perfect sideways bail · that plus a cardboard box.
- **Hot Desk** (office chair, Steps): perfect bail · land a flat spin · land it on your feet.
- **Stat!** (gurney, Parkade): thrown 20 m · thrown 25 m · that plus 30,000 points.
- **Lent rides.** `chooseRide(id, persist, loan)` skips the lock when `loan` is true, and Career passes it. A lent ride is not stored. The next non-Career run (`startRun` with no active Career contract) hands a still-locked ride back for the cart.

## Tests

- New `tools/tests/ride-sounds.js`: each new ride's loop is playing while rolling and stopped by the report. Its line plays with a caption, its crash replaces the cart's, and the cart plays none of the ride sounds.
- New `tools/tests/ride-contracts.js`:
  - the lock note and no ride switch on a fresh save
  - all three contracts cleared with their rides at 12 stars
  - the wrong ride misses the ride goal
  - Chapter 5 open at 45 Career stars, Stat! on a lent gurney (2+ stars), and the cart back for the next Arcade run
- `postcard.js` stubs the viewer's `downloads` capability for the busy, accepted, declined and unavailable cases.
