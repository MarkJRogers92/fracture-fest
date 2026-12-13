# Fracture Fest 2.2.2 · Right stick camera

Based on 2.2.1 (`d280882`). The owner manages publication on [ChatGPT Sites](https://fracture-fest.markjrogers92.chatgpt.site). See [START-HERE-CLAUDE.md](START-HERE-CLAUDE.md) for development instructions.

## Controls

Use the right stick to orbit the rider while aiming, rolling, airborne or settling. The left stick still steers and performs tricks. R3 means clicking the right stick. It resets zoom and centers the camera behind the rider along the launch heading. It follows the course direction instead of following the rider’s tumbling head. A retry restores automatic framing.

In a replay, move the right stick to switch to Orbit. Pause the replay first to look at a single instant. More → Camera lets you switch between Director, Wide and Orbit. In Orbit you can also drag the scene. Manual camera changes are ignored during clip capture. Closing the replay restores the report view.

## Implementation

- `src/59h-camera.js` handles the radial 18% dead zone, response curve, pitch limits, world-space bearing, recentering and existing wall clearance. Input uses real frame time so slow motion and playback speed do not alter the rate.
- `src/60-game.js` passes the standard gamepad’s right axes and button 11 through existing UI checks. The left stick still owns steering. `src/59s-double.js` routes camera input to the rescue simulation independently of the main recording.
- `src/57-replay.js` keeps the launch heading in the session recording. Orbit follows the recorded chest pose. Paused input redraws without seeking, and fixed obstacles are checked without using the final resting positions of dynamic physics bodies.
- The controller help, flight card and roll prompts distinguish the two sticks. No changes to scoring rules, save keys or assets.

## Verification

- 144 unit tests passed. `tools/tests/orbit.test.mjs` checks dead zone, missing axes, radial limits, R3, vertical stops and input rates from 20 to 144 fps.
- `tools/tests/stick-camera.js` exercises the real gamepad poll in Chromium with simulated standard inputs, including simultaneous steering, in-flight tricks, recentering, menu isolation, paused and moving replays, seeking, camera selection, report restoration and retry.
- Rebuilding the game independently produced byte-identical offline and web editions. `WEB-SHA256.txt` lists all 339 web files. Only `index.html` and `game.js` changed on the Site.
- No physical controller or Mac Safari hardware was available. Stick feel, drift and the R3 mapping on nonstandard controllers still need a hardware check.
