# Fracture Fest 1.54.0 | Course Scout and Final Sale Mall

**Released December 11, 2026.** 1.54 came in as an outside review candidate built on the 1.53 head (`c928b8f`). I reviewed it, integrated it onto `claude/brave-babbage-ivkq4f` with two small fixes, ran the full checks and published it. Because 1.53 was never published, this release also brings the 1.53 course loops and mall PA to the live game.

## Review and integration

The candidate's base was exactly the branch head, so nothing newer needed preserving. It came as one commit (`e6c824b`) and fast-forwarded cleanly. Rebuilding from its source reproduced its committed `index.html` and `dist/` byte for byte.

**Kept, and why:**
- **Bloom fix.** The high-pass guard zeroes a NaN or infinite sample before the bloom blur can spread it into a black frame. The replaced line exists exactly once in the pinned three.js 0.187 shader. The distant trees now bake one normal per triangle instead of relying on screen-space flat shading, and look the same. `mall-frame.js` holds the case.
- **Undefined smoothstep calls.** Five GLSL `smoothstep(a, b, x)` calls in the sky and grade shaders had `a > b`, which the GLSL spec leaves undefined. They are rewritten as `1 - smoothstep(b, a, x)`. The flare's on-screen fade called three's `MathUtils.smoothstep(x, min, max)` with its arguments in the wrong order, so the flare hardly ever faded near the screen edge. It does now.
- **Camera framing.** In portrait, the aim camera now looks down the line of travel; in 1.53 it showed mostly floor. On the title, the camera cuts to a newly chosen course instead of flying through walls. It also keeps the guard out of the foreground on guarded courses. Before-and-after screenshots on desktop and iPhone 13 bear this out on every course I checked.
- **Safety launch advice.** I checked every Safety tip in Scout against the stage definitions in `56-safety.js`. All but one matched (fixed below).
- **Replay clock.** Glass spray, splash drops, the pool ripple and the escalator treads are now pure functions of time with their event lists stored on the run, so scrubbing works both ways. Live effects can't overwrite a replay, because `update()` returns early while a replay is open.
- **Mall look and lighting.** The skylight glare that whited out the fountain in 1.53's aim view is gone, and the mall reads better at every angle I captured. The extra low-sun fill outdoors lifts shadows without washing out the sky.
- **Glass panes drawn single-sided.** Safe: each pane is a thin box, so a front face points each way.

**Changed:**
- **The fountain froze on the title and in Scout.** The new water and streams ran on `G.simT`, which only advances during a run. The water now keeps its own clock, replays still drive it from their sim time, and reduced motion still holds it still. New test: `tools/tests/mall-water-motion.js` (failed first, then passed).
- **Mercy Ramp Safety tip.** The tip said to brake down "the first flight", but the stage asks for both flights; it now says both.
- **A camera comment.** The landscape aim offset had landed under the Set Dressing comment. The comment is back where it belongs.

**Dropped:** nothing.

### Speed

`tools/perf-compare.js` (iPhone 13 emulation, Performance setting, the median of 120 frames mid-crash) first suggested Skyline Parkade had become 34 to 48% slower, with the mall up 12 to 18%. I didn't take that at face value, because draw calls and triangles were unchanged.

The 120-frame window holds a burst of 40 to 50 very slow frames (130 to 260 ms each in software rendering) about a second after the crash starts. Both builds have it: 1.53 just as much as 1.54. With that many slow frames, the median lands on the slowest of the fast frames, so a few milliseconds early in the crash swings the result widely. One build scored 6.4 ms in one run and 9.0 ms in the next.

The mean of the same 120 frames is the steadier figure. Three rounds per course, 1.54 against 1.53:

| Course | 1.53 | 1.54 | Change |
| --- | ---: | ---: | ---: |
| Civic Center Steps | 116.2 ms | 104.9 ms | −10% |
| Skyline Parkade | 93.4 ms | 83.7 ms | −10% |
| Final Sale Mall | 79.7 ms | 75.5 ms | −5% |

The one real cost: on Parkade, the first 20 frames after impact average about 4 ms more each, about 70 ms in total, once per crash. Bisecting by file, it goes away only when the camera file or the game file is reverted as a whole. Reverting the aim arrow, the power meter or the run-start camera cut alone doesn't remove it. Texture and geometry uploads are within one texture and seven geometries of 1.53. I couldn't pin it further in software rendering, and the whole crash window is still faster than 1.53.

The slow burst predates this release and is worth its own look on a real phone. It arrives in plain ragdoll, before the X-ray, with no special effect running.

## Suite and publish

**Suite:** 55 tests, 0 failed, with 3 parallel jobs (`FF_TEST_JOBS=3 bash tools/run-tests.sh`), including the new `scouting.js`, `mall-frame.js` and `mall-water-motion.js`. `friends-board.js`, which timed out under load on the 1.53 run, passed this time.

**Published:** version `1797030467-a242`, over 1.52.0 (`1797017137-924a`), as a patch of 13 files. Every other served file was already byte-identical to this build. The artifact serves 75 files, all matching `dist/`.

| File | sha256 |
| --- | --- |
| `index.html` | `8daba7346d0645a52f8ccba13c9c9020fbc43c33551a647ae1e564e854ec635a` |
| `game.js` | `ca9d836859bc5c38e4a535d0d87283c9f8ab60977651d438406fe47339eb6f54` |
| `sfx/amb_carwash.mp3` | `d2f252c3743069a7d67601cbb2be9b4d02d2aa504a868df495ffdf5a7a1f44cc` |
| `sfx/amb_garage.mp3` | `76c784c2e345d455bf8cfc4a95153dd1e4f2c3eabab04cd96239b48404b35d8f` |
| `sfx/amb_plaza.mp3` | `43940f4bbbe74556e0170be3154b75556decfc71889a016f598a7895fba2a8a6` |
| `sfx/amb_ramp.mp3` | `cf1a5b67d442cc06ee4e81a9a8914ae3f5afb646f033d8bbf61a8608609e7f31` |
| `sfx/amb_skate.mp3` | `4c7a5906dc591e320273b249ebb831e12290d63956813cfa471d3d9cc00fdebc` |
| `sfx/amb_yard.mp3` | `f305fdb497c68dd8d2cdb7801f966529944376cf2679e475e9855ff3a3e0e94d` |
| `sfx/pa_aisle.mp3` | `76f0fb35e6aa1ae20991841eac90dfcc637535fcb1ba43bf9dec6bc4b45c5396` |
| `sfx/pa_cart.mp3` | `001c4fdd6c6ec1415cad5ad529933921eea95d8b83b2eafba967477834b0e63e` |
| `sfx/pa_escalator.mp3` | `873fa28036093f4d80e90e739e7c275edaf7d364601d341b10f509247694bc04` |
| `sfx/pa_paramedic.mp3` | `427c4f6cd63a89bdbc0202dc4277e4d8b2104108e895b1e523e9b01e80d48fc9` |
| `sfx/pa_sale.mp3` | `3973d3e2c432203cb911adab3ad5a642dd32f2154cc29f54730b88c625b40ce1` |

## Try it

Open `index.html` in a current desktop Chrome browser. Select Final Sale Mall, then **Scout**. Move from the down escalator to the fountain and food court. Start from there, try a short launch and compare it with a full charge. Watch for the ring spreading from your actual splash point. After a glass break or splash, drag the replay across the hit in both directions. Switch to Safety Trials and scout the same course again for different advice.

- **Course Scout** shows the actual course and its lighting at three positions on each of the seven courses. The controls work by touch, keyboard and controller. The camera stays still with reduced motion enabled. The title simulation stays active, including its 1.53 sound rules. There is no extra render pass or separate scene for the preview.
- **Starting a run** now uses illustrated course buttons and a closer camera. An outlined arrow and brighter dashes follow the ground. The Arcade meter has a numeric percentage, making it easier to repeat a launch. Safety keeps its green release band.
- **Final Sale Mall** has recessed shop displays, new wayfinding, terrazzo and brass inlays, light strips, palms, an illuminated balcony and a fountain with 16 curved streams. The pool shader adds ripples and foam directly to the water. Skylight direction stays consistent indoors. Outdoor lighting has more fill in low sun.
- **Replays** retain the glass and splash event lists with each recorded mall run. The playhead drives shard spray, drops, the impact ring and both escalators. A seek doesn't rerun physics, play a fresh sound or award points. Returning to the report restores the current run.
- **Cost and compatibility**. No new models, libraries, audio or paid assets. No intentional changes to collision shapes, score rules, progression or the save format. The existing 48 MP3s ship with both builds.

## Where to review

| Files under src | Main changes |
| --- | --- |
| 00-head.html, 59k-scout.js, 59h-camera.js, 60-game.js | Course selector, scout controls, preview positions and launch HUD |
| 10-core.js, 11-lighting.js, 19-backdrop.js | Tree shading, bloom guard, sky, flare, course lighting and redundant environment bake |
| 25-mall.js, 25b-atrium.js | Storefronts, merged props, balcony and water animation |
| 25a-glass.js, 57-replay.js | Single-pass shard rendering and reversible effects |
| 30-rider.js | Cart sign fit |

## What the candidate checked

The two new regression tests exercise different failures. `tools/tests/scouting.js` checks three distinct shots per course, wraparound, reduced motion, Escape and restored focus, simulated controller shoulders and Back, Safety advice, launching from Scout, charge readout and replay scrubbing. With a scripted glass break and splash, the test saw 57 shards and a ring age of 0.25 seconds, then zero shards and no ring before the hit, then the same 57 and 0.25 seconds after seeking forward.

An intermediate build rendered a black frame during the first mall bail cue. At 1280 × 720 an invalid HDR pixel on the top edge propagated through the blur. Inspecting each draw traced that pixel to the distant pine trees behind the glazing. The trees now use face normals calculated once from their triangles. This keeps their faceted look without relying on screen-space derivatives for tiny faces. The high-pass filter also rejects invalid samples before bloom spreads them. The seven frames measured by `tools/tests/mall-frame.js` stayed visible. Each had zero invalid values across the entire half-float scene buffer before bloom and no WebGL errors. This regression targets one reproducible case. Other devices and camera angles may still have unrelated flicker.

### Cost in the mall

The same test ran on both standalone files using Chromium with SwiftShader, Balanced quality, 1280 × 720, the same seed and an 88% cart launch. The sample starts at the first open bail cue, then advances six times at 1/60 second. It counts the whole render including shadows and the security inset.

| Metric | 1.53 | 1.54 review |
| --- | ---: | ---: |
| Median draw calls | 661 | 490 |
| Median triangles | 354,086 | 353,754 |
| Standalone bytes | 15,399,402 | 15,423,208 |

The measured change is 25.9% fewer draw calls and a 0.1% decrease in triangles. An earlier sample gave 662 and 491 calls with about 2% more triangles. That variation makes the triangle difference inconclusive. The biggest savings come from merging the parts of each moving prop, retaining separate rigid bodies, and avoiding redundant transparent draws. Model loading and camera visibility affect the totals. These figures cover one scene in software rendering. They cannot establish a frame-rate change on a physical device.

### Test scope

During development, 37 unit cases and 15 targeted browser scripts passed. The browser checks cover the two new regressions, mall mechanics, mall sounds, course beds and PA captions, responsive layout, menus, visual rendering, shadow stability, the security guard, X-ray readability, bail timing, Safety landings, the tumble camera and the web build. The visual test covered nine sections including sign fit, contact shadows, lighting and replay. A repeat of the phone audio test and the web asset test timed out during concurrent software rendering. Both passed on rerun. The web test now closes completed scenes between its three scenarios. The original assertions remain in place.

The complete suite and physical-device tests remain open. The ZIP's `handoff/verification` directory contains the selected logs, including the original 1.53 frame sample. See `handoff/screens` for game captures. The phone shots use an emulated iPhone 13 viewport at screenshot scale 1. The standalone game is identical to the ZIP's `index.html`.

## Release checks still needed

- Check controller navigation, iOS Safari and Android on real hardware. On a phone, watch frame pacing during a glass break with the guard inset visible, and check PA caption clearance in portrait and landscape. Also watch frame pacing about a second into a Parkade crash (see Speed).
- Compare the Scout advice against a soft cart launch and the heavier vehicles. Treat the tips as guidance, since ride and mutator choices affect range.
- The bloom safeguard uses the pinned Three.js high-pass shader. Recheck the shader hook and the seven-frame test when upgrading Three.js.
