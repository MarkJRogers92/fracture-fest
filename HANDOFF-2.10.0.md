# Fracture Fest 2.10.0 · Pick your next stunt

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site) · [Previous release](HANDOFF-2.9.4.md)

## Where to start

- **Next up** offers a first lesson, an unfinished challenge on your current course, or the Daily Shift when you've cleared the set. Pick a challenge to see its target while aiming. **Crash now** still goes straight to play. Career suggests an unlocked contract and Safety Trials shows the next medal target.
- **Settings → Keyboard controls** changes the two main actions, retry and the four letter keys for movement. Choose a key already in use to swap them. Escape cancels capture. The arrow keys still work and P stays available for pause. Keyboard settings stay on this device. The air card adds a turn symbol for flailing and a star for posing.
- In Crash Arcade, open **Set Dressing → Setup library** while aiming at Civic Center Steps, Freight Yard, Skyline Parkade or Final Sale Mall. Store up to 12 setups. Use **Share or import** to copy a code or web link. Codes include the course, ride, mutators and props. Names stay in your save. Existing prop codes work and locked items stay locked. Daily puzzles use their own rules.

## Saves

A new best ghost keeps priority when the game needs to free recording space. The normal budget is 1,572,864 characters for the combined recording data. A browser that runs out of room can retain fewer. The report tells you if the recording could not be saved. Course records, stars, credits and equipment are separate from ghost recordings.

Save files and codes keep recent ghosts first. Exporting an older, oversized save leaves the original intact and shows a notice when older recordings are omitted. Loading an oversized legacy file also checks the remaining progress against the transfer limits. The recovery snapshot in this tab uses the same budget.

## Performance and testing

The sound loader starts with up to three requests. It prioritizes the current rider, venue, ride and early impacts. Background effects load one at a time. The build still contains all 53 effects. With Classic on Civic Center Steps, the first synchronous batch went from 53 files (1,982,766 bytes) to 3 (238,402 bytes) in three local Chromium runs. These are scheduled requests, not a frame rate or download time measurement.

The renderer prioritizes distinct hidden materials during warm-up. Automated ride checks run by vehicle. Outfit checks divide the nine riders into three groups and test motion and replay separately. The launch sound test waits for the required sounds instead of guessing from a count.

Run the build and checks in [the project guide](HANDOFF.md). The new browser checks are in `tools/tests/polish.js` and `tools/tests/setup-library.js`. The large-save round trip is in `tools/tests/save-transfer.js`. The sound queue has offline and web tests in `tools/tests/sound-loading.test.mjs`.
