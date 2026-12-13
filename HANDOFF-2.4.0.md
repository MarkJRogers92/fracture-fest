# Fracture Fest 2.4.0

## Playing

The game now processes active runs in fixed 60 Hz ticks. Steering, charge, impact slow motion, combo timers and replay recording use the same clock. The normal physics step stays at 120 Hz. Repeated runs use a stable course layout, physical glass fragments and injury sequence. Daily Shift also includes the date in the run seed. Changing your inputs still changes the result. Existing scores, replays and unlocks stay on the device. Older scores can reflect the previous timing rules.

Replay saves the exact pose at the strongest impact, including when the hit falls between normal samples. Frame stepping and the edited reel can return to that same pose.

The first crash now gets priority in shader warm-up. The course picker keeps names together, the phone air panel leaves space for the flight hint, and the camera checks for blocked shots at Gutterball, Last Putt and Funeral Home. The splash gives the selected rider time to load.

## Checking this release

Install Node 24, Chromium through Playwright and FFmpeg (including ffprobe). Run `npm ci`, `npm ci --prefix tools/tests`, `npm run build`, then `node --test tools/tests/*.test.mjs`. Run `node tools/tests/refresh-rate.js` for the four fresh-profile comparisons and `FF_TEST_JOBS=2 bash tools/run-tests.sh` for all browser checks. The shader regression runs the 26 venues in thirteen groups. To repeat a single venue use `node tools/tests/first-crash-warm.js plaza`.

The 2.3.1 baseline remains at af59569. Build from source before publishing the web directory.
