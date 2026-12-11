# Fracture Fest 1.52 | Mall cop and mall sounds

1.52 adds two things to Final Sale Mall: the security guard, who chases the cart down the escalator, and the mall's own sounds. Nothing on the other six courses changes how it looks or plays.

## What the player gets

### The mall cop

- The Meshy security guard from the Civic Center Steps, Freight Yard and Skyline Parkade now also guards the mall. He stands on the upper floor 2 m to the side of the cart's line and 3 m ahead of the start, beside the top of the escalator. He turns to watch you while you aim.
- On launch he whistles, shouts **HEY!** and gives chase as on the other courses. On the mall he does not stop at the first drop: he follows the cart onto the down-escalator and runs down the moving steps after it.
  - He keeps between the escalator's sides (at most 2.15 m from its centre) with his feet on the steps.
  - He gives up after 3.6 s of chasing (2.6 s elsewhere), or at the escalator foot.
  - Then the steps carry him on down at the treads' speed (0.6 m/s) while he stamps and glares.
- The security-camera feed in the corner shows him running down the steps at the camera. As on the other courses, it is off on the Performance setting and steps aside for the air card and the X-ray hit.
- He is not there in Safety Trials, as on every course.

### Mall sounds

Four recorded sound effects (ElevenLabs sound effects v3), each picked from two takes:

| File | What | Length | Used |
|---|---|---|---|
| `glass.mp3` | a shop pane shattering: crack, then pieces tinkling on tile | 1.2 s | every glass break, lighter and higher for a small pane |
| `splash.mp3` | a body slapping into shallow water, spray falling back | 1.3 s | every fountain splash, louder for a faster hit |
| `mall_amb.mp3` | escalator hum, far-off shoppers and footsteps under the glass roof | 9 s seamless loop | while the mall is the picked course, from the title on, quietly (level 0.2) |
| `mall_chime.mp3` | the speakers' two-note ding-dong | 2 s | every 30 to 48 s on the mall (the first about 8 s in) |

- The old synthesized glass smash and splash are kept as stand-ins for the moment before the recordings decode, so the game never goes silent.
- Picking another course fades the loop out over about a second, and the chime stops.

## How it is built

- `src/56h-guard.js`: a `mall` spot `[2.0, 3.0]`, and a `DOWNHILL` table for courses where the chase carries on down a slope. That table sets where below the deck he may run, the half-width he keeps to, the chase time and reach, and the belt speed under him once he stops. Other courses keep the original edge rule (stop at the first drop of 0.1 m).
- `src/25-mall.js`: `Mall.treadSpeed` is exposed for the guard. The course descriptor has `bed: 'mall_amb'`. `Mall.update` plays the chime. `splash()` plays the recording.
- `src/25a-glass.js`: `sound()` plays the recording (with a 0.06 s cooldown, so a multi-pane smash in one step is one shatter).
- `src/50b-sfx.js`: `SFX.bed(name, level)` holds one course background loop (`bedPlaying()` names it). `src/60-game.js` calls it each frame with `activeCourse.bed`.
- `assets/sfx/` and `dist/sfx/`: the four new files, 92 KB in all (mono 44.1 kHz; 64 kbps, the loop 48 kbps). The loop was made seamless with a one-second equal-power crossfade of its tail into its head.

## Decisions

- The chase stays visual, with no collider, as on the other courses.
- The guard keeps the security-camera feed's 3.6 s. On the mall the chase runs a little past it.
- Takes were chosen by measurement rather than by ear. For the chime, the take with two clear pitches (800 Hz then 636 Hz). For the glass, the one with the cleaner transient and brighter tail. For the splash, the one that did not clip. For the loop, the one with the steadier level.
- The generation cost 64 credits: 8 takes at 8 each. The quote before generating was about 200, from the estimate tool.

## Checks

| Check | Result |
|---|---|
| `security-guard.js` | plaza, Freight Yard and Parkade unchanged. Mall: on the deck, 2 m off the line, facing the cart; shout, chase, stomp; dropped 3.9 m down the escalator, never past its sides, feet on the steps throughout (off by 0.00 m); rode 3.15 m after he stopped; camera feed 3.6 s |
| `mall-sounds.js` (new) | no loop on the plaza; the mall loop on the title and in the run; 2 chimes in 90 s; recorded glass and splash; loop and chimes stop on the plaza |
| Screens | desktop 1280×720 and iPhone 13: aim with the guard by the escalator, the chase in the camera feed, him on the steps and stamping; no page errors |

**Speed.** iPhone 13 emulation, performance setting, during a crash at 0.9 charge, 1.52 against 1.51 on the mall, four interleaved rounds with round 0 dropped. Frame time 6.8 ms against 6.5 ms (+5%, inside the renderer's ±20% noise), with draw calls the same (350). The Parkade read 6.3 ms in the same run.

**Full suite:** 51 tests (the 50 from 1.51 plus `mall-sounds.js`), 0 failed, on the release build.

## Published

Published to the public artifact (https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7) as version `1797017137-924a`, over 1.51's `1797005618-192c`. Changed: `game.js` (sha256 `3f00d9db…`) and `index.html` (`61d7b073…`). Added: `sfx/glass.mp3`, `sfx/splash.mp3`, `sfx/mall_chime.mp3` and `sfx/mall_amb.mp3`. All six hashes were checked against the served files after publishing. Models and `rapier.wasm` are unchanged.
