# Fracture Fest 2.2.0 · Crash reports and launch voices

Built from 2.1.1 (`729c4dd`). The owner manages [the public Site](https://fracture-fest.markjrogers92.chatgpt.site). See [START-HERE-CLAUDE.md](START-HERE-CLAUDE.md) for development instructions.

## Crash Arcade

The emergency department sheet puts the score, estimated bill, condition and a small X-ray together. Retry is the primary action. Rescue rider starts the rescue challenge when eligible. Tap the X-ray for diagnoses or expand Score breakdown to see the points behind a run. Rank progress and challenges remain visible. Stunt Book, Gazette and Challenge sit in the footer when available.

The report is built in `src/60-game.js` and styled in `src/00-head.html`. Rescue and Gazette hooks live in `59s-double.js` and `59v-hall.js`. Safety Trials and Party retain their own results. No scoring, physics or progress migration.

## Launch audio

The first eligible launch draws a short phrase from six voices. One to three wordless starts separate spoken lines during play. All 16 clips play before the deck resets. The game prefers a different speaker and remembers the rotation in `ff-launch-v1` across reloads when local storage is available. The corresponding full line enters the recent banter history to reduce echoes. Report narration frequency is unchanged.

Use Full rider reactions and spoken banter to hear the clips. Reports only keeps the effort sounds. The caption setting is independent. See `src/50b-sfx.js` for cue times and `src/50c-banter.js` for line history. Only when editing the cuts, run `python3 tools/audio/launch.py` with NumPy and FFmpeg before building. The checked-in MP3 reuses the existing performances.

## Verification

- 140 unit tests passed. Eight Chromium checks passed in software rendering — `intake`, `menus report`, `settle-report`, `double-take`, `web-build`, `reactions`, `rider-dialogue` and `ride-sounds`.
- The intake test exercised 53 starts, 17 spoken calls and five effort variations. It checked a Tilt County Fair run at 1280×720, 1460×842, 390×844, 320×568, 568×320, 844×390 and 768×1024. The actions stayed visible and no horizontal overflow was detected. It also opened the chart, breakdown and Gazette, then retried.
- A separate build matched the offline file and the web directory. Of 339 web files, 336 match 2.1.1, two were rebuilt and `sfx/launch_calls.mp3` is new. Hashes are in `WEB-SHA256.txt`.
- Physical Mac Safari and phone playback still merit a listening and layout check. Only the targeted browser suite ran. See the Site deployment record for publication status.
