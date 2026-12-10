# Fracture Fest 1.41 | Replay and rendering pass

This version builds on the local 1.40 candidate at `e58fca8`. Open the root `index.html` to play offline. Use the contents of `dist/` for the existing web deployment.

## Player changes

- The replay dock separates playback controls from replay scopes and export. In **Bail timing**, the two timeline marks show when the press was accepted and when the rider left the cart. **Press** and **Release** jump to those moments and pause, so you can compare them.
- Opening a replay from an ER report action returns keyboard or controller focus to that action when you go back. Leaving the Best trick orbit restores the report's camera.
- Choose **Portrait 9:16** under **Clip** before saving. The export is 720 × 1280 and crops toward the rider. **Original** exports the same view dimensions as before. Both include the game's audio.
- The security monitor has a clearer frame. It captures the scene at 15 Hz and displays the cached picture between captures. It reuses the shadows from the main view. The full-size view and the simulation run independently of the inset. In a two-second, 60 Hz browser probe, the inset went from 120 scene renders to 30. Each remaining frame composites one textured rectangle, and the inset does not recalculate shadows. This measures render work, not total device frame rate.

## Verification commands

```sh
npm ci
npm run build
npm ci --prefix tools/tests
npx --prefix tools/tests playwright install chromium
bash tools/run-tests.sh
```

`tools/tests/cliptest.js` needs `ffprobe` to verify the downloaded video dimensions, timing and audio. The replay and security-feed targets also use standard Chromium through `FF_CHROMIUM_PATH` when supplied.

## Claude release decision

Review the replay dock on a narrow phone and compare both clip formats. Play a run on a course with the security guard in Balanced or High, and check that the monitor appears, then clears the air HUD on a narrow screen. If you judge the build ready, publish using the existing workflow, confirm that the published build can start a run, and report the URL, commit and test results.
