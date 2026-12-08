# Fracture Fest 1.8 — handoff

This builds on 1.7.1 (see `HANDOFF-1.7.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Bullet Time (`src/37-mutators.js`, `src/54-gear.js`, `src/60-game.js`)

- **Arcade.** The new mutator `bullet` ("Bullet Time") unlocks at 8 stars. It sets air slow motion to 0.3× instead of the default 0.55×. Daily Shift skips it, as it skips every unlockable mutator.
- **Safety.** The new gear item `focus` ("Reflex Training") costs 25 and then 45. Its levels give 0.55×, 0.42× and 0.3× air speed.
- **How the scale is chosen.** `update()` takes `Gear.airSlow()` in Safety and `Mutators.airSlow()` in Arcade, and passes the result to `Aerial.timeTarget(settings.airSlow, scale)`. A null scale means the default.
- **Cue.** The first time the air slow motion drops below 0.95× in a run, it plays `SFX.bulletTime(deep)`. That is a whoosh, and a pitched-down version for scales under 0.5.
- **Camera.** During air slow motion (not impact slow motion) the ragdoll camera moves in by up to 20% and narrows the FOV from 50 to 43.

## 2. Sampled sound effects (`src/50b-sfx.js`, `assets/sfx/`)

- **Samples.** There are 16 sound-effect samples made with ElevenLabs text-to-sound. Each is a mono 64 kbps mp3, trimmed and loudness-normalized, about 150 KB in total.
  - Impacts: `crack1`, `crack2`, `ribs`, `slam`, `car`, `bench`, `foam`, `cart`.
  - Voice: `scream`, `oof`, `fall`.
  - Crowd: `cheer`, `ooh`.
  - Other: `whoosh`, `bullet`, `birds`.
- **Embedding.** `tools/build.mjs` embeds every `assets/sfx/*.mp3` as base64 JSON in `<script type="application/json" id="sfx-data">`, so the game still runs offline from one file. `SFX.load()` decodes them after the first user gesture.
- **Mixing.**
  - `AU.dry` is a second bus that skips the slow-motion lowpass, so screams and the crowd stay clear in slow motion.
  - `AU.setVolume(v)` drives both buses.
  - Only one voice line plays at a time, and only one crowd reaction.
- **Events.**
  - `fracture(part, speed, big, xray)`:
    - Picks the rib crunch for torso parts and `crack1` for the rest.
    - Layers `crack2` on big breaks.
    - Screams at most every 1.8 s (pitched to 0.62 during an X-ray), and falls back to an oof in between.
  - `bodyHit` plays a slam or oof, plus the surface sample for cars, benches and foam.
  - `cartCrash` plays when the cart hits something hard.
  - `fall` plays on release, with a 75% chance.
  - `spin` whooshes on every half turn.
  - `knockout` plays for a grade 2+ concussion.
  - `cheer` and `ooh` play on the report and after tricks or big breaks.
- **Synth layers.** The original synthesized layers in `AU` still play under the samples.
- **Debugging.** `SFX.recent` keeps the last few played names.

## 3. Crowd (`src/59d-crowd.js`)

- **Building.** The first frame on a course builds its spectators and caches them in `courseGroup.userData.crowd`.
- **Placement** (automatic, from raycasts):
  - Rows sit on both sides of the launch lane from `lip − 3` to `lip + crowdReach` (default 26). Each side has three rows, starting at `crowdGap` (default `max(7.2, huckWidth/2 + 5.2)`).
  - A spot needs:
    - a flat (normal.y > 0.93), large surface within 4.5 m of the course ground
    - no overhead geometry within 2.4 m
    - no overlap with a `course.crowdAvoid` box (the garage uses one to keep the moving car's lane clear)
  - The cap is 72 spectators (40 on Performance quality). Each course gets about 67–75.
- **Rendering.** Spectators are four `InstancedMesh`es (legs, torso, head, arms) with per-instance shirt, trouser and skin colours.
- **Behaviour.**
  - They turn toward the cart or rider.
  - `Crowd.react('cheer' | 'ooh', delay)` spreads a reaction outward from the rider. Cheer hops and pumps the arms; ooh leans back with hands to the head.
  - Spectators dive aside when the rider comes within 2.4 m.
  - The "Reduce camera shake and flashes" setting removes the hopping and swaying.

## 4. Crowd Hype (Arcade)

- **Meter.** `RUN.hype` runs from 0 to 1. `Crowd.hype(amount)` adds to it (Arcade only):
  - landed tricks: 0.07 per turn, +0.05 per extra trick kind, +0.04 with a landing style, at most 0.4 per landing
  - fractures: tier 3 adds 0.04, tier 4+ adds 0.07, or 0.12 with an X-ray
  - a grade 2+ concussion adds 0.1
- **HUD.** The **CROWD** bar sits under the combo bar (`#hype`). It glows on each gain and pulses when full. Filling it shows "CROWD GOES WILD" and a cheer.
- **Crowd.** The share of spectators who keep bouncing between reactions grows with hype, and they hop higher.
- **Report bonus.**
  - 25% or more: **Crowd Pleaser**, paying `hype × 2400` rounded to 50.
  - 60% or more: **Crowd Went Wild**, same formula.
  - 100%: **Standing Ovation**, 3,000.
- **Regression.** Over the regression runs, Arcade hype ranged from 0.04 to 1.0.

## 5. Motion trails (`src/59c-trails.js`)

- **Ribbons.** Four additive ribbons, always facing the camera, follow the forearms and shins (30 points each).
- **Strength** follows `1 − timeScale`, so the trails show only in slow motion.
- **Colour.** Gold by default, cyan while flipping, violet while rolling, mint in Safety.
- **Hidden** in replays and X-ray.

## Checks

- `regress3.js` covered every mode, ride and course plus a Daily Shift run, with no console errors.
- All 16 samples were confirmed to decode and play during real runs.
