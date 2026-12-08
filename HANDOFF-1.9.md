# Fracture Fest 1.9 — handoff

This builds on 1.8 (see `HANDOFF-1.8.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Sky and backdrop

### Sky (`src/10-core.js`)
- **Shader.** The sky dome shader is rewritten:
  - a three-band gradient (deeper zenith `0x1b57b8`, a thinner horizon haze band)
  - warm haze toward the sun
  - two cloud layers: lit cumulus and high cirrus streaks
  - a sun disc with a halo
- **Clouds.**
  - The cumulus are 5-octave fbm projected on a plane overhead, and drift with `skyUniforms.uTime`.
  - They self-shadow: a second noise sample offset toward the sun darkens their undersides.
  - The edges facing the sun get a silver lining.
  - Clouds near the horizon sink into the haze.
- **Haze colour.** `FOG_COLOR` is now a cool haze, `0xcdd8e2`, instead of beige, so distance reads as blue air.

### Backdrop terrain (`src/19-backdrop.js`, new)
- **When it's built.** `Backdrop.build(course, footprints)` runs once per course, right after the course geometry, and adds a `backdrop` group to `courseGroup`.
- **Footprints.** `addStatic` records the bounding box of every static piece (`FOOT`) while a course builds. Boxes more than 200 m away or larger than 300 m (the plaza's 800 m lawn, the road strip) are ignored.
- **Terrain ring.** A polar mesh of 220 × 60 segments starts at the edge of the course's own ground along every direction (a slab test against the footprint boxes) and runs out to 560 m.
  - **Height.** Hills (fbm) rise over the first 60 m past the edge. A ridged-noise mountain range rises between `mtnR` (default 250–390 m).
  - **Colour, by vertex:**
    - field patchwork on the flats
    - grass on the hills
    - forest bands
    - rock on the steep high ground
    - snow above the snow line, with a noisy edge
  - **Material.** `MeshStandardMaterial` with `polygonOffset`, so it never z-fights the course ground. The backdrop uses 70% of the scene fog density (`thinFog`), so ridgelines stay readable.
- **Palettes.**
  - `green` (plaza, skatepark, ramp)
  - `urban` (Freight Yard, parkade)
  - `desert` (car wash: no trees, terraced mesas)
- **Trees.** About 520 instanced low-poly pines and broadleaf trees (260 on Performance quality) grow where the forest mask is set.
- **Distant skylines.** `CONFIG[id].city` places a cluster of office towers on the terrain (merged per material), tallest in the middle. Courses with one: Freight Yard, skatepark, parkade (biggest), ramp. The plaza keeps its own city.
- **Birds.** Three flocks of 7 birds circle the course. Wing flapping runs in the vertex shader (`aPhase` per instance), with gliding gaps. `Backdrop.update(dt)` drives the birds and the cloud clock every frame.

### Office facades (`TX.windows`, `cityFacade()` in `src/20-level.js`)
- **Texture.** A new 512 px facade: 4 bays × 4 floors per 12 m tile, floor bands, mullions, sky-gradient glass, about 7% warm lit windows and a few blinds.
- **Matching maps.** `TX.windowsRough` makes the glass smooth, so it picks up the sky environment. `TX.windowsGlow` makes the lit windows glow.
- **Roofs.** `cityFacade` turns faces pointing upward into plain roofing in the shader (box UVs used to put windows on the roofs).
- **Coverage.** Used by `MAT.cityA`–`cityD`, the parkade towers and the backdrop cities.

## 2. Live hype multiplier
- **Formula.** `hypeMult() = 1 + 0.4 × RUN.hype` (Arcade only).
- **What it multiplies:**
  - `award()` (injuries)
  - `Tricks.land()`
  - the car wash Full Service
- **HUD.** The CROWD bar shows the current multiplier, e.g. `×1.24`.
- **End bonus.** Smaller now that hype pays during the run:
  - `hype × 1500` for Crowd Pleaser (25% or more) and Crowd Went Wild (60% or more)
  - 2,000 for Standing Ovation (was 3,000)

## 3. Voice lines (`assets/sfx/vo_*.mp3`, `SFX.line` in `src/50b-sfx.js`)
- **Source.** Eight lines made with ElevenLabs v4 in the "Quibble" cartoon voice. They are trimmed, loudness-normalized and mono 64 kbps, about 175 KB in total.
- **Lines:**
  - `vo_head` — "Ohhh... my head..."
  - `vo_arm` — "AAAH! My ARM!"
  - `vo_leg` — "MY LEG! MY LEEEG!"
  - `vo_back` — "Ohhh... my back... my BACK!"
  - `vo_breathe` — "Can't... breathe..."
  - `vo_okay` — "I'm okay! ...I'm okay."
  - `vo_meant` — "Totally... meant to do that."
  - `vo_ow` — "Ow. Ow! Ow ow ow ow OW!"
- **Rules.** `line(name, after)` plays each line at most once per run, queued after whatever voice is already playing.
- **Triggers:**
  - **Big break:** the line for that part type (`PART_LINE`).
  - **Grade 2+ concussion:** `vo_head`.
  - **Very hard hit with no break:** sometimes `vo_ow`.
  - **Settle (`SFX.settle`):** one verdict line, skipped on a knockout:
    - `vo_okay` for a nearly clean run
    - `vo_meant` after a trick or huck
    - otherwise sometimes `vo_ow`

## 4. Best trick replay (`src/57-replay.js`)
- **Recording.** `Tricks.land` calls `Replay.trick(name, pts, airT)`. Recorded frames now carry `sim` (game time), so the clip starts at the frame where the rider took off.
- **Best trick.** `finish()` stores `run.bestTrick`, the highest-scoring trick.
- **Buttons.** The ER report shows **Best trick** next to **Watch replay**, and the replay console has a **Best trick** button.
- **Playback.**
  - Trick mode plays from takeoff − 0.25 s to landing + 0.9 s, at half speed on top of the recorded slow motion.
  - The camera is a slow orbiting close-up (`playback.closeup`, FOV 46).
  - Picking another mode restores the speed the player chose.

## 5. Trick tuning
- **Slack.** `Tricks` `SLACK` went from 0.4 to 0.55 rad, so a full turn now counts from 91% instead of 94%.
- **Why.** Test flips often ended at 93% and showed "FLIP 93%" with no payout.

## Checks
- `regress3.js` covered every mode, ride and course plus a Daily Shift run, with no console errors.
- Horizon renders of all six courses confirmed the terrain, skylines, trees, birds and sky.
- In real-time runs the voice lines play: the right body-part line after a big break, queued behind the scream.
- A landed trick produced the **Best trick** report button. The replay played the trick with the orbiting close-up.
