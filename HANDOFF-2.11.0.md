# Fracture Fest 2.11.0 · The Perfect Crash

Local build on `gpt/2.11.0` from 2.10.0 at `2437dc9`. [Player guide](README.md) · [Previous release](HANDOFF-2.10.0.md)

## Try it

Pick **Crash Arcade → Tilt County Fair** with the shopping cart. Aim a little left, release at about 55% and bail to the right on orange. The cart keeps rolling after ejection, so it can hit the other bell. Each bell pays 900 points. Ringing both in one run pays another 1,200. The fair keeps its original course ID, records and challenge list.

On the report, use **Retake bail** to return just before the bail window or an early press. The approach slows down until you bail. Practice gives a timing verdict and a separate practice score. Your original result stands. Choose **Match launch** for a scored run with the same aim and power. Tap Charge to use the previous power or hold to change it. Retry works as before.

Open **Rider → Goals** to see the selected rider's three goals. The 27 goals progress from Rookie to Regular, Headliner and Legend. A gold star marks a completed rider. Try Gran Slam on the new **Mobility scooter**, available immediately in Arcade. Hold Load during the approach for Electric Surge. When airborne, release Space and hold Shift to pose, or hold Space and steer to flail.

## What changed

- Practice replays the original steering, fore/aft and Load inputs against a rebuilt physics world. It returns control up to 0.55 simulation seconds before the original bail or window. Practice skips scored settlement, rewards, clock progression and new replay saves. These controls and rider goals belong to ordinary free Arcade runs.
- Rider goals use `ff-rider-goals-v1`. Each rider has a three-bit completion mask. Save transfer includes the key. The roster still uses the same physics for every rider.
- The six Tripo faces now have individual expression masks. Impact recoil and protective arm motion use the rendered pose. The follow camera uses the existing collision forecast for near walls and adjusts to slides. Manual camera and reduced motion keep their own framing.
- Display screens shatter at the superstore, courthouse boxes shed paperwork and construction barrels spill hardware. The original bodies still determine contacts and scores. Debris can be scrubbed backward in replay. Material sounds, the scooter motor and bell tones use the existing audio system.
- Settled debris stops uploading unchanged instance data. The in-memory best replay list keeps up to eight recently used setups and releases a course when its scene leaves the three-course cache. Saved high scores and ghosts are separate. An older session replay may no longer be available after switching setups or courses.

## Local checks

The scooter reached the report on all 25 Arcade courses. A simulated side bail rang both bells without moving the cart or rider by hand. Two repetitions of a steered, loaded launch at Civic Center Steps matched the recorded position at handover and left game save keys unchanged. The three new breakables passed live contact, backward seek, settled buffer and retry checks.

The High graphics comparison used desktop Chromium with Metal, a 1280 × 720 viewport at device pixel ratio 1, Classic and the same seeded launch. Each course sample covered 120 rendered frames during a crash.

| Course | 2.10.0 paired FPS | 2.11.0 paired FPS | 2.11.0 earlier solo FPS |
| --- | ---: | ---: | ---: |
| Civic Center Steps | 49 | 59 | 41 |
| Mall | 50 | 59 | 42 |
| Tilt County Fair | 57 | 60 | 45 |

The two builds ran in alternating order on each course for the paired check. Frame rates varied with machine load. These short samples cannot establish a general speedup or predict performance on a phone.

The build passed 228 Node tests and 493 SHA-256 checks. Across development, 24 targeted Chromium suites passed, including the scooter on all courses, all nine riders' wardrobe fits on all six rides, expressions, replay, camera, Bail Focus, refresh-rate parity, mobile layouts and the served web build. The full CI matrix and physical phones were outside this local check.
