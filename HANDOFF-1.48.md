# Fracture Fest 1.48 | Outfit look pass, lighter load, moving outfits

1.48 rebuilds every Wardrobe item that was made in code so it looks good on every rider and every ride. It stops the web build downloading characters on stages they never appear on. It also makes the outfits move: the cape ripples, the wings flap, and a bone-breaking crash knocks the hat clean off (the replay shows it too). Design: `docs/superpowers/specs/2026-12-10-outfit-look-1.48-design.md`. Plan: `docs/superpowers/plans/2026-12-10-outfit-look-1.48.md`.

## What was wrong

- **The code-built hats were rough.** They were simple shapes perched on a single head size, so they floated on the Meshy rider, sank into the Patient, and let the classic rider's own cap poke through. The bandage did not wrap the brow, and the halo did not ring it.
- **Back items sank into rides.** On the office chair and the wheelchair the IV pole, wings, cape and rocket pack sat inside the backrest or handle. On the gurney they stood up into the mattress.
- **Every item was many meshes.** The cap alone was 8 draw calls.
- **The web build downloaded the medic, guard and attendant at boot on every course**, about 2 MB with their textures, whether or not the stage had them.

## What the player gets

- **Hats made for each head.** The Hospital Cap, Crash Test Dummy Dome, Stunt Visor, Head Bandage and Ortho Halo are built around each rider's own skull, so they hug the classic rider, the Meshy rider and the Patient alike.
  - The cap is a crinkled bouffant with a pleated elastic band.
  - The dome has quartered test-dummy markings, a rim and a chin strap with a buckle.
  - The visor is a terry headband with a mirrored brim.
  - The bandage wraps the brow three times, with tape and a little seep.
  - The halo rings the brow on four pins.
  - The Traffic Cone (scuffed, with reflective bands) and the crown sit on top of the head.
  - Any hat hides the classic rider's own backwards cap.
- **Back items clear every ride.**
  - The IV pole has a clear bag, a drip chamber and a line to the arm.
  - The cardboard wings are marker-feathered and taped on.
  - The cape is a printed hospital gown streaming from a tied collar.
  - Each sits above the cart handle, wheelchair handles, wagon or chair back. On the gurney they are laid out for a rider lying down: the pole stands clamped to the rail, the wings spread to each side, the cape becomes a blanket, and the rocket pack is strapped to the chest.
- **The cape ripples** with your speed, and with the crosswind in Safety drills. It is still at rest.
- **The wings beat** while you are in the air and fold back to rest on the ground.
- **The hat flies off.** A hit that breaks a bone knocks the hat clean off, and so does being flung clear of the cart in Safety. It flies with your head's speed, spins, bounces once and lies where it lands. It goes back on for the next attempt, or when you wear a different hat. Trying a hat on leaves the fallen one where it lies. The replay shows the hat on the head until the hit and lying in the same spot at the end. X-ray hides it like every outfit. With Big Head on, the flying hat is head-sized.
- **Medical File portrait.** The file opens on an 80 px portrait of your rider in the outfit you wear. It is drawn again only when the rider or the outfit changes. On a phone, the patient number moves to its own line so the title stays on one.
- **Lighter first load (web build).** The medic loads once you leave the title screen (she stands by Safety crash mats and runs to the rider after any crash). The guard loads only on the courses he guards outside Safety, and the car wash attendant only at the car wash. On the default course the title screen no longer downloads the medic or the attendant, about 1.6 MB with their textures. A character that arrives mid-run waits for the next title or aim before appearing, so nobody pops into a crash.

## How it is built

- `src/59i-outfits.js`
  - `FIT` gives each rider a skull ellipsoid, a brow height and a back offset. Fitted hats (`{ brow: true }`) are built in head space for the rider wearing them and rebuilt when the rider changes.
  - Helpers: `wrap` (a band round the skull), `loop`, `shell` (a dome on the skull), `strap` and `pleated`.
  - Small textures are drawn once on canvases, each 256 px or less (speckle, scuffs, prism tape, dummy quarters, terry, gauze, brushed metal).
  - `merge()` bakes each item into one mesh per material. Every item is 4 meshes or fewer.
  - Back items are built `seated` or `supine`. `RIDE_BACK` lifts them clear of each upright ride. On the gurney they are rebuilt in the ride's frame.
  - `rig()` keeps the cape cloth's rest shape and each wing's triangles and hinge. `animate()` moves them on the CPU only while the item is shown, taking speed from how far the chest moved.
  - The flying hat: `flyer` (a group in the scene holding a copy of the worn hat), `knock(vel)`, `hatOff()` (as drawn), `showHatOff()` (for replay frames), with one bounce at 0.3 restitution, then rest.
  - `portrait()`: one off-screen render, a centre-square crop scaled to 160 px, cached by rider, hat, back and film.
- `src/60-game.js`: `Outfits.knock(head velocity)` on a tier-3 or worse injury and on a Safety throw clear. `FF.chooseRide` for tests.
- `src/57-replay.js`: the flyer is a recorded object, each frame stores `hatOff`, and playback shows it. Closing restores the live state. `seek`, `span` and `close` are exported for tests.
- `src/56e-medic.js`, `src/56h-guard.js`, `src/56i-attendant.js`: `wanted()` decides when each one loads (the boot-time loads are gone). A `shown` gate keeps a late arrival hidden until the next title or aim. For the medic, the gate only holds her post by the mat.
- `src/55f-stats.js`: the portrait in the file's header, with its phone layout.

## Decisions made while building

- **Hats are fitted per rider**, using a skull ellipsoid calibrated visually with marker rings, instead of a single scale. Measuring the skinned meshes on the CPU disagreed with what was drawn.
- **Ride clearance is measured where the item is.** It uses the highest ride vertex in a 25 cm column around the item, plus downward rays for box mattresses, rather than at the chest.
- **The gurney rebuilds its back items for a rider lying down.** Turning the upright build on its back left them through the mattress.
- **The medic also loads off the title in every mode.** She runs to the rider after every crash, not only in Safety, so she downloads while you line up. On a very slow connection she may miss the first crash.
- **The cape and wings take their speed from how far the chest moves.** This works the same seated, after a bail, in a replay and in the fitting screen.
- **`hatOff()` reports the hat as drawn**, so replay frames read correctly. Outside a replay it is always the live state.
- **The portrait camera widens on a tall screen**, so the phone's centre-square crop shows head and shoulders, not just the face.

## Checks

- **`outfit-look.js` (new, browser).**
  - `hats`: every hat on every rider is visible, 4 meshes or fewer (or the crown model), fitted to the brow where it should be (the bandage wraps it, the halo rings it), and hides the classic cap, including during a back-item try-on.
  - `backs`: every back item on every ride and every rider has at least 40% of its height above the ride beneath it. The lowest was 65%.
  - `motion`: the cape is still at rest and ripples when rolling at speed. It does not move while hidden in x-ray. The wings are still on the ground and beat in the air.
  - `hatFlies`: a seeded crash breaks a bone and the hat comes off on that hit, lands on the ground and stays. The replay shows it on before the hit and at the same spot at the end, and closing the replay leaves it there. A try-on hides it and leaves it lying. X-ray hides it. Retry puts it back. A Big Head knock is head-sized. A Safety throw knocks it off without a break.
  - Each failed before its change.
- **`web-build.js`.**
  - A clean save on the title for 8 s requests the guard and neither the medic nor the attendant.
  - Safety on the plaza requests the medic.
  - The car wash requests the attendant. With his model held back 4 s and the run already going, he stays hidden through rolling and the crash and appears back at aim.
  - Failed before the change.
- **`medical-file.js`.** The portrait is 160 px and shown at 80 px. Wearing the cone changes it, and reopening with nothing changed returns the same picture. On iPhone 13 the title is one line. Failed before the change.
- **`carwash-fans.js`** now loads the medic before its synchronous runs, as `safety-landing.js` and `carwash-attendant.js` already did. Its assertions are unchanged.
- **Performance** (the 1.47 method: iPhone 13, during a crash, two rounds each, this machine):

  | Outfit | 1.47 draw calls | 1.47 frame ms | 1.48 draw calls | 1.48 frame ms |
  |---|---|---|---|---|
  | None | 264 | 6.43–6.48 | 264 | 6.20–6.27 |
  | Crown, rocket, amber | 261 | 6.31–6.61 | 261 | 6.28–6.48 |
  | Dome, wings, amber | 269 | 6.30–6.68 | 263–264 | 6.35 |
  | Cone, cape | 267 | 6.41–7.34 | 263 | 6.56–6.66 |

  Triangles stay at 299k–313k in both. Frame time is unchanged within noise and draw calls are the same or fewer. The moving cape and wings cost nothing measurable.

- **Screenshots** on a 1280 × 720 desktop and an iPhone 13, listed below: every hat on every rider and every back item on every ride, compared with 1.47; the cape at speed; the wings in the air; replay frames of the hat leaving and landing; and the Medical File portrait.
- **Final review:** a self-review by the author; no separate reviewer was available.
- **Suite:** `DONE: 47 tests, 0 failed`.
- Version 1.48.0. Published to the public artifact as version `1796944319-1775` (patch: `game.js` and `index.html`, the only `dist/` files that changed; the sha256 of both matches the build).

## Open

- Ghost sharing and the colour-safe cues are still on hold, as the user asked.
- A small tuft of the Patient's hair shows through the cap and the dome, and on the Meshy rider the bandage's crown strap reads as a thin arc.
- The bone-breaking hit starts the x-ray slow-motion, which hides outfits, so the first moment of the hat's flight is hidden. It is seen flying for about half a second after the x-ray and landing.
