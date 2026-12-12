# Fracture Fest 1.71.0 | League Night

Shipped as part of [1.71.1](HANDOFF-1.71.1.md), which records the review fixes, voice clips, publication and verification. This includes the [1.70.1 guidance changes](HANDOFF-1.70.1.md) on top of the published 1.70 branch at `5f3b77e7da33544e2dc57da22637e7adb3d1e532`. Native Mac verification remains open. Read the [player guide](README.md) for controls.

## Play first

| Where | What to try |
|---|---|
| Crash Arcade → Gutterball Lanes | Try a 90% push, then bail on orange. A tipped pin pays 400. All ten earn another 3,000. The ceiling displays follow the rack in replays, including backward seeks. Three challenges and three contracts use the new pin counts. |
| Gutterball Lanes → Lane Party | Choose 2P, 3P or 4P. Share one device for three frames each. A strike scores 13. Other throws score the pin count. Retry before the scoreboard repeats the current turn. Ties are allowed. End match clears the table. No solo records, progression or XP are awarded. |
| Crash Arcade → Circuit → Crash Crown | Ten stops across all eight cart courses. Score damage and Style. Draft nine perks from a pool of 16, with 12 possible pair bonuses. Two redraws per tour. High stakes can cost 25% of that stop, or 50% with Bad Bet. Collect all ten stars for a 75,000 bonus. The airport is the finale. |
| Crash Arcade → Stunt Book | The shortcut sits beside Scout. Pick a card to start guided practice. Retry keeps the lesson. Courses clears it. Progress across 13 moves and six signatures goes Bronze, Silver and Gold at one, three and five completed runs. The pause and report shortcuts allow review without starting over. |
| Hard landing in Arcade | Hold Shift to load on the approach or to pose in flight. Release before impact and tap again for a rebound while the bar is lit. LT works on a pad. On touch, lift off Pose and tap Bounce. A held button never earns a rebound by itself. |
| Freight Yard | Take out a stack. Breaking a prop scatters nearby boxes or bags. Link separate breaks and panes within 1.4 seconds. Each additional break adds 250 more than the last, capped at 1,000 per break. This runs in free Arcade and Crash Crown. |
| Safety Trials → Skill run | Optional goals on the seven ordinary courses. Bank each of 21 badges with a medal. A badge pays five once. A first three-badge sweep pays ten more per course. Maximum 175 credits. A normal trial keeps the existing medal rules. |
| Skyline Parkade | Aim all the way right, let go of steering and release the push in the gold band. Stay seated and roll through EXIT. In Skill run, coast until the brake cue and hold through the line. Holding the brake from the start misses the timing badge. |
| Settings → Banter | Off, Reports only, Regular and Read aloud if available. The last option reads the exact report text using an installed local English voice, when available. No speech text is sent to a service by the game. |

## Choices and implementation

- **Timing** — `src/59a-style.js` and `src/59n-rebound.js` use a 0.55-second simulation window. Input edges are buffered for that specific opportunity during hit stop. The cue follows the active input method. A missed opportunity adds a retry tip.
- **Practice and records** — `src/59a2-school.js` and `src/56j-trial-skills.js` add `ff-stunt-mastery-v1` and `ff-trial-skills-v1`. Existing discoveries start at least at Bronze. Crown records use `champion` inside `ff-circuit-v1`. These keys participate in save transfer. Device settings remain local. Lane Party is an in-memory match.
- **Tours** — `src/59l3-championship.js` and `src/59m-circuit.js` use separate random streams for offers and destinations. Redrawing never changes the route. A retry replaces the pending score. Choosing a destination commits the previous result.
- **Bowling** — `src/27-bowling.js` models ten rigid pins. A tip beyond 55 degrees sets a bit in the rack mask, even if a pin bounces upright. Replay captures that mask with the prop transforms. `src/59o-lane-party.js` keeps match scores separate. The extra course is excluded from Daily Shift so past seeds and friends’ codes keep their meaning.
- **Comedy** — `src/modules/banter.mjs` contains 260 original written lines in 28 pools, including different reactions for strikes, one pin left, gutter balls, big air and chain reactions. A run draws from eligible lines, with recent history across retries and varied speakers. Existing recorded rider lines have a four-attempt and 35-second cooldown and a two-line cap per attempt. Spoken PA and rider captions remain verbatim. New jokes are report dialogue, with optional local synthesis. No new actor recordings or paid services.
- **Audio** — `tools/audio/bowling.py` generated the original 15-second mono Gutterball ambience. The decoded MP3 measured −21.43 dB RMS, peak 0.363, seam step 0.014. The checked-in file is the master for the build. Normal builds need no audio tools.
- **Graphics** — adjusted overlapping surfaces, floor and wall decal depth, and the camera near plane. The postprocessing targets now match the physical canvas at fractional pixel ratios. A stale first animation timestamp used to run timers backward and could overdrive X-ray color. The clock now clamps elapsed time. Stable limits pixel ratio to one and disables shadows, bloom, ambient occlusion, lens flare and the guard feed. Reduce motion and flashes remains separate.

## Verification

Chromium with SwiftShader, including emulated phone layouts. The tests below were run during integration. The final course trim and SVG scoping fixes are visual only. The release reviewer should run the complete suite on the final checkout.

| Check | Result |
|---|---|
| Node rules and data | 58 passed, zero failures. Includes 256 seeded championship routes, mastery migration, scoring, deck exhaustion and outcome gating. |
| Offline regression | 30 base runs across modes, courses and rides plus Daily Shift. One report per run. No HTTP requests or page errors. |
| Gameplay | The test runs covered a ten-stop Crown including redraws and retry, both five-stop risk tours, every Skill run sweep, ordinary Parkade EXIT, Stunt School, a touch-only Firework, missed and successful Shift taps, and the Domino payout and reset. |
| Save transfer | Two Chromium contexts carried across a Crown record, mastery, badges, Career and credits while keeping the receiving device’s Banter settings. The input and tutorial transition checks passed. |
| Bowling | A 90% perfect bail achieved a strike. Checked replay masks, switching courses, scoring and reset. One full six-turn two-player match, rematch, 3P and 4P startup, solo return and save isolation passed. |
| Audio and UI | All nine loops and the mall PA, four banter settings, simulated local speech and cancellation, scouting, responsive title and aim, and hosted asset loading passed. The shop click timed out under parallel software rendering. The shop and report sections passed on rerun with a longer Playwright action timeout. |
| Moving-camera depth | Civic planter, Civic road, Drainpipe mural and Parkade sign each sampled at 24 angles. Prior build had 15, 7, 1 and 1 wrong depth winners. This build had zero in all four sweeps. Stable and Balanced switched correctly. A forced one-second stale animation timestamp left title X-ray off. |

### Render workload

Same seeded input on the offline files, 390 × 844, Performance, classic rider, motion reduction enabled. Each crash figure averages four sampled frames. This compares draw workload. It does not establish real-world frame time or battery use.

| Course | 1.70.1 calls | 1.71 calls | 1.71 triangles |
|---|---:|---:|---:|
| Civic Center Steps | 255 | 255 | 309,714 |
| Skyline Parkade | 251 | 251 | 189,859 |
| Final Sale Mall | 251 | 251 | 178,861 |
| Airport Baggage Claim | 239 | 239 | 212,722 |
| Gutterball Lanes | — | 229 | 193,262 |

### Before publication

1. Confirm the actual integration branch head and current live artifact. Preserve any newer work and player saves. If 1.70.1 has landed separately, integrate only the remaining changes.
2. Run `npm ci`, `npm ci --prefix tools/tests`, `npm run build` and `node --test tools/tests/*.test.mjs`. Run the complete `tools/run-tests.sh` suite and the project's frame-time comparison. Run `SCHOOL_TOUCH=1 node tools/tests/stunt-school.js` for touch controls.
3. Check Safari and Chrome on a real Retina Mac. Orbit the Civic planter and road, Drainpipe wall and Parkade exit, resize and switch Balanced → Stable → Balanced. Compare with and without reduced motion. Test sound and optional device narration. Native macOS, physical gamepads and real phone GPUs remain unverified.
4. For the recorded 1.70 live build, the hosted delta is `dist/index.html`, `dist/game.js` and **`dist/sfx/amb_bowling.mp3`**. Preserve the `sfx/` path. Compare the live manifest for any other differences. Keep the root `index.html` for offline play.
5. Follow [the release workflow](HANDOFF.md#7-releasing-and-publishing). Confirm live hashes, load an existing save, play the new course and report the URL, version and commit. Update these notes with the actual result.

## Publication record

Published with the review fixes as 1.71.1, artifact version `1797116244-31be`, on December 12, 2026. See [the 1.71.1 notes](HANDOFF-1.71.1.md) for hashes, tests and the ElevenLabs cost (about 9,441 credits). The previous public build was 1.70.0, `1797106137-b64c`.
