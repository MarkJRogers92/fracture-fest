# Fracture Fest 1.10 — handoff

This builds on 1.9 (see `HANDOFF-1.9.md`). Build with `npm ci` and `./build.sh` as before.

## 1. Controls: one press bails and starts a trick

Before, the Space press that bailed was not counted as "held", so a flip needed a second press. Now:
- `actionDown` / `actionUp` in `src/60-game.js` track `G.actionHeld`.
- When the rider is released (`releaseRider`, Crash Arcade only), a held button turns straight into a flail/trick hold (`G.wantsFlail = true`). Adding an arrow then flips.
- `G.actionHeld` is cleared on `actionUp`, `cancelInput`, touch cancel and gamepad loss.
- The title text and the bail cue (`BAIL WINDOW · HOLD + ARROW TO FLIP`) say so.

## 2. Time of day (`src/11-lighting.js`, new)

`Lighting` holds three presets: `day`, `golden`, `sunset`. Each one sets:
- the sun direction (`SUN_DIR` is changed in place, so the sky uniform and the shadow light follow), sun colour and intensity
- the hemisphere light colours and intensity
- the sky: zenith, mid, horizon toward the sun (`horizon`) and away from it (`horizonAway`), sun-side haze strength (`hazeK`), sun colour, lit and shaded cloud colours (`cloudLit`, `cloudDark`)
- the fog colour (away from the sun), the sun-side fog colour and the fog density
- the tone-mapping exposure and the environment intensity
- how brightly lit windows glow on city facades (`Lighting.register` is called by `cityFacade`)
- cloud-shadow strength, flare strength and flare tint

`apply()` re-bakes the environment map with `bakeEnv()` (now a function in `src/10-core.js` that disposes the previous target).

Course defaults (`AUTO`):

| Course | Default |
| --- | --- |
| plaza (Civic Center Steps) | day |
| loading-dock (Freight Yard) | golden |
| skatepark (Drainpipe Skatepark) | sunset |
| garage (Skyline Parkade) | day |
| carwash (Suds City) | sunset |
| ramp (Mercy General Ramp) | golden |

- `selectCourse` calls `Lighting.course(id)`.
- **Settings → Time of day** (`#tod`, saved as `settings.tod`) calls `Lighting.setMode('auto' | 'day' | 'golden' | 'sunset')`.

## 3. Cloud shadows and sun-side fog (shader chunk patches in `src/11-lighting.js`)

- **Shared uniforms.** `ffCloud` (vec4: strength, wind time, `sunDir.x / sunDir.y`, `sunDir.z / sunDir.y`) and `ffFogSun` (colour) are added to `THREE.ShaderLib` lambert, phong, standard, physical, toon and shadow. They are plain JS objects, not `Vector4` / `Color`: `UniformsUtils.clone` passes plain objects through by reference, so every program shares one value.
- **World position.** `shadowmap_pars_vertex` declares `vFFWorld` and `shadowmap_vertex` writes it (instancing and batching aware). Only lit shaders include those chunks.
- **Cloud shade.** `lights_pars_begin` declares `ffCloudShade()`: 4-octave value noise sampled where the ray toward the sun leaves the point, drifting at about 3 m/s. `lights_fragment_begin` multiplies the directional light by it, right after `getDirectionalLightInfo`. The patch warns in the console if the three.js chunk text changes.
- **Sun-side fog.** `lights_pars_begin` also defines `FF_LIT` and `ffFogTint()`, which leans the fog colour toward `ffFogSun` when looking toward the sun. `fog_fragment` uses it in lit materials. The backdrop's `thinFog` uses it too. The sky's horizon uses the same weighting, so ridgelines melt into the sky.
- **Performance.** On Graphics → Performance, cloud shadows are switched off (`Lighting.setQuality`, strength 0).
- **Wind time.** Comes from `skyUniforms.uTime`.

## 4. Lens flare (`GradeShader` in `src/10-core.js`)

- **Uniforms.** New `uSunUV`, `uFlare` and `uFlareTint`.
- **Per frame.** `grade.render` is wrapped. Just before the grade pass it projects the sun to the screen. `uFlare` is the preset's flare strength times an on-screen fade (zero when the sun is behind the camera).
- **Occlusion.** The shader reads 9 taps of the HDR frame around the sun. Only the sun disc is bright enough to pass, so buildings, the rider and clouds all hide the flare. The sun disc itself now dims behind cloud cover.
- **Elements:**
  - a glow and a starburst
  - an anamorphic streak
  - a thin chromatic ring
  - six ghosts along the line through the screen centre
  - a little veiling glare
- **X-ray.** The flare is suppressed in x-ray.

## 5. Checks run

- **Regression.** The full run (every mode, ride and course, plus the Daily Shift) reached the report with no page errors.
- **Hold test.** One Space press bails and a held arrow flips.
- **Settings test.** Time of day switches and persists. Auto follows the course. Performance mode zeroes cloud shadows.
- **Screenshots.** All three presets were checked on Civic Center Steps, Freight Yard and Drainpipe Skatepark (overview and sun-facing views). Suds City was checked at sunset, and the gameplay camera on Skyline Parkade, Mercy General Ramp and the skatepark in both their default and sunset.
