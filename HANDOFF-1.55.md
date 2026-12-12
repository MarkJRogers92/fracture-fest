# Fracture Fest 1.55.0 | Smoother first crash, honest speed check

**Released December 12, 2026.** Two items from the 1.54 follow-up list: remove the slow frames around the first crash, and fix the speed-check tool that misread 1.54. Nothing in the game looks or plays differently.

## 1. The slow burst after impact was mostly the test tool

1.54's notes reported a burst of 40 to 50 frames of 130 to 260 ms about a second into every crash. That burst was the measuring tool, not the game. `perf-compare.js` drew about 70 frames in one go without letting the browser paint. Software rendering stalls when it is fed that way. With one paint between frames, as in real play, the same Parkade crash averages 5.1 ms a frame with one slow frame (63 ms), instead of 80.8 ms with 32 frames over 50 ms and a 2.9 s stall.

What was real is smaller and only happened **once per course visit**. The first crash drew things that had never been drawn before, and each one built its shader and uploaded its textures on the spot:

- **The fans:** a fan model stepping into the front row (34 to 40 ms).
- **The X-ray:** the skeleton, its materials, the impact ring, debris, droplets, scuffs and the words over the crash (about 85 ms, then 20 ms follow-ups).

A second crash had none of this.

## 2. Warm-up (`src/14-warm.js`)

The game now draws those hidden things once, off screen, before they are needed. This happens a dozen objects at a time, for at most about 10 ms a frame, while a quiet screen is up: the title, aiming or the report. Each batch is drawn on its own camera layer into a 16×16 target, so a slice never redraws the course.

- **What it draws:** hidden effects, model templates kept out of the scene (the fans), and the parts the X-ray swaps in (the look is switched on and off around it). It also draws the overlay scene, because the crash words use different shaders there (no fog, no lights).
- **What it leaves alone:** anything already in view, which loads as it always has. Another course's cached set is skipped.
- **When it runs:** after the loading screen, on a course's first visit, and when a model finishes loading. It keeps a record of what it has drawn, and starts the record again if the lights, fog or shadow setting change.
- **Nothing visible changes:** every visibility, culling, count, layer and X-ray change is undone in the same frame.
- **Colour buffers made up front:** the impact debris, droplets and scuffs now create their colour buffer when they are made. The first `setColorAt` used to add it at impact, which switched the shader to a variant nobody had warmed.

**First try, dropped:** warming everything on the loading screen made the first crash just as smooth, but added about 1.2 s before the title in software rendering. The loading screen is back to 1.54's step, and the work moved to quiet frames.

**Test:** `tools/tests/first-crash-warm.js` plays the first crashes of a visit on all seven courses. On each, it bails at the cue, as the X-ray test does, and retries up to three crashes until one shows the X-ray. It fails if any shader is built from launch to the end of the X-ray. On 1.54 it fails, with 9 shaders on Civic Center Steps. On 1.55 it passes everywhere, with 0 shaders and the X-ray on the first crash on every course. `FF.Warm` is exposed for tests.

### Measured (iPhone 13 emulation, Performance setting, software rendering, one paint per frame, two rounds)

| | 1.54 | 1.55 |
| --- | ---: | ---: |
| Load to title | 6.0–6.9 s | 6.1–6.4 s |
| Course pick | 170–200 ms | 180–200 ms |
| First crash, slowest frame: Civic Center Steps | 102–105 ms | 46–53 ms |
| First crash, slowest frame: Final Sale Mall | 74–75 ms | 31–32 ms |
| First crash, slowest frame: Skyline Parkade | 36–41 ms | 31–34 ms |
| First crash, average frame | 7.2–8.9 ms | 7.2–8.6 ms |

The remaining slowest frame on Civic Center Steps (about 47 ms) is the same frame on a second crash (37 ms). It is the per-crash cost of the break itself, not a first-use stall.

In this software renderer the title runs at about 5 frames a second. The warm-up there finishes about 5 s after the title and about 2.7 s after picking a new course, and it carries on while aiming. A real phone runs many more frames a second, so it should finish much sooner.

## 3. Speed check (`tools/perf-compare.js`)

- **One paint per frame:** it now waits for the browser to paint between frames, including the 12 frames before it starts measuring. This removes the stall the tool itself caused.
- **New figures:** it reports the **mean**, **p95**, the median, and how many of the 120 frames took over 33 ms. In 1.54 the median alone swung by 40% between runs; compare means.

Mid-crash speed, 1.55 against 1.54 (rounds 1–3 of 4; 120 frames each):

| Course | 1.54 mean | 1.55 mean | p95 (1.54 → 1.55) | Frames over 33 ms |
| --- | ---: | ---: | ---: | ---: |
| Civic Center Steps | 8.3 ms | 8.0 ms | 18.2 → 17.7 ms | 1 → 1–2 |
| Freight Yard | 8.2 ms | 7.9 ms | 14.5 → 13.5 ms | 1 → 0 |

The mean and p95 are steady from round to round (within 0.3 ms), and draw calls and triangles are unchanged. 1.55 is within noise of 1.54, slightly faster if anything. There is no slow burst.

## Suite and publish

- **Full suite:** 56 tests, 0 failed (3 parallel jobs). That is the 55 from 1.54 plus the new `first-crash-warm`.
- **Screenshots:** desktop 1280×720 and iPhone 13, on the title, a mall X-ray crash and the screen after it, 1.54 against 1.55. They look the same apart from the things that are random on every load (the rider's shirt colour and the crash words). Scores, breaks, framing and menus are the same, so nothing looks worse.
- **Published:** version `1797039946-bc59`, over `1797030467-a242` (1.54), on December 12, 2026. It was a patch of 2 files; the other 73 files are unchanged from 1.54. The artifact still has 75 files and is still public.

| File | sha256 (published = `dist/`) |
|---|---|
| index.html | `1840bc62208af7f18fda84a2f5bfd74850c8016d9b40fb88013eaa460308599e` |
| game.js | `ffdfa53bb06dd3618cada7e256cbb276be557c1e56070f053260efd883ed1f87` |

## Still to do (yours)

- A check on a real phone: a mall glass-break run, a Parkade crash, and the PA captions in portrait and landscape.
