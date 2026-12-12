# Fracture Fest 1.71.1 | League Night, voiced

Published December 12, 2026 as artifact version `1797116244-31be` at https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7. This release contains everything in [1.71](HANDOFF-1.71.md) and [1.70.1](HANDOFF-1.70.1.md), plus the review fixes listed below. Existing saves load unchanged. No storage keys were added or renamed.

## What changed after review

| Area | Change |
|---|---|
| Banter voice | All 260 report lines now have a recorded clip (`assets/voice/<key>.mp3`, mono, 48 kbps). Each clip's key is FNV-1a `banterKey(text)` in `src/modules/banter.mjs`. Regular reads every second eligible report aloud. **Every report out loud** (formerly "Read aloud if available") reads all of them. Device text-to-speech is used only as a fallback for that option, and only when a line has no clip. Clips play through the dry bus at the same level as the rider lines. A stale clip is never played after Retry or after leaving the report. |
| Banter tone | 22 lines were rewritten to be cruder, at the owner's request. The README says so: **Reports only** keeps the jokes silent, and **Off** skips them. |
| Gutterball ambience | `assets/sfx/amb_bowling.mp3` is now an ElevenLabs sound-effects loop with distant rolling balls, pin crashes and crowd murmur. It is a 15-second equal-power crossfade loop at −21.8 dB RMS. `tools/audio/bowling.py` still builds the older synthesized loop. |
| Bowling bail warning | On Gutterball, landing on the run-in caused a speed spike. That pulled the ready phase down to 0.28 seconds. `arrivalSpeed()` now uses the energy the cart gains on the drop, and `huckSpan()` takes the fastest speed across the window. All 27 course and charge combinations now give a 0.42–0.50 s ready phase and a 0.33–0.52 s window. |
| Late-bail note | The 1.71 rebound tip had replaced the early/late bail note on the report. The order is now bail note, then rebound tip, then the run tip. |
| Web build | `dist/voice/` ships the 260 clips. Each one is fetched only when its line is read, so the web build's first load is unchanged. The offline `index.html` embeds them, which raises its size to 19.3 MB. |

## Voice cast (ElevenLabs library voices)

| Voice | Speakers |
|---|---|
| Callum – Husky Trickster | Rider |
| Boone | Witness, Judge, League captain |
| Emma – Wry | Doctor, Triage, Billing, Claims desk |
| Aussie Alan | Medic, Ground crew, Baggage crew, Foreman |
| Andrea | Instructor, HR, City clerk, Gate agent |
| Ruby B | Attendant, Cashier, Lane attendant |
| Jacob L. | Security, Mall PA, Dispatch |
| Clover | Local kid, Lane desk, League night |

Generation cost: about 9,433 credits for voices and 8 for the ambience (roughly 9,441, about $1.90).

## Verification

| Check | Result |
|---|---|
| Full suite (`tools/run-tests.sh`, 83 tests, three jobs) | 82 passed on the first run. `first-crash-warm` timed out under parallel load. It then passed alone, and passed again with Gutterball added to its course list (9 courses, 0 programs built after warm-up). |
| New and changed tests | `banter.test.mjs` 7/7: every line has a clip, no orphan clips, key format, recorded reads, stale-decode guard. `banter-ui.js`: 260 embedded clips, Regular and Every-report play the expected keys, TTS fallback once clips are removed. `web-build.js`: 260 hosted clips, report fetches only the voiced clip. `bail-window.js`, `rebound.js`, `course-sounds.js` and `mall-sounds.js` pass. Each new test was mutation-checked against the regression it targets. |
| Speed (iPhone 13 emulation, mean frame time) | Plaza 8.40 → 8.17 ms (−2.8%, rounds 1–3). Garage 8.4 → 7.7 ms (−8%, rounds 1–2). Within the +10% budget. |
| Retina rendering | WebKit (Safari engine) at DPR 2, 1470×956, Balanced: WebGL 2, canvas and buffer 1764×1147 match, resize to 1440×936 correct, no errors, Gutterball and Plaza screenshots clean. Chromium at DPR 2 also clean. **Native Safari on a real Mac is still unverified.** |
| Publish | Two `publish_files` calls: 256 voice clips first, then the last four clips with `index.html`, `game.js` and `sfx/amb_bowling.mp3`, so the new page never went live without its clips. Live hashes for `index.html` (`15afbc24…`), `game.js` (`01e0f511…`), the ambience and the spot-checked clips match `dist/`. The artifact now holds 337 files. |

## Still open

- Native Safari and Chrome on a real Retina Mac, physical gamepads and real phone GPUs.
- The desktop and phone screenshot tour was skipped for this release, at the owner's request to finish.
- `first-crash-warm` can time out when the suite runs with three jobs on this container. Run it alone if it fails.
