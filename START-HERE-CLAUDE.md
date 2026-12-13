# Fracture Fest 2.3.1 · Development handoff

This is the complete standalone project. The owner manages publication on [ChatGPT Sites](https://fracture-fest.markjrogers92.chatgpt.site). Work locally, review and test, then return a source patch and notes. Do not publish, deploy, push to GitHub, change access or replace the Claude artifact. These instructions supersede historical release directions.

Read [the release notes](HANDOFF-2.3.1.md), [the project guide](HANDOFF.md) and [the player guide](README.md). This update starts from 2.3.0 (`3bba669`), built on 2.2.2 (`3a18304`), built on 2.2.1 (`d280882`), built on 2.2.0 (`0a52aff`), built on 2.1.1 (`729c4dd`), which builds on 2.1 All Modes (`969e736`), which builds on 2.0 The Big Break (local source `7491a92`), which integrates Bad Decisions 1.90 (local source `7655540`) and 1.81, which includes 1.80 Overdrive and the final 1.71.1 audio and timing work. Do not stack older patches. Preserve any later development separately and reconcile by source file.

In the GitHub checkout, build before opening the root `index.html` for an offline playtest. Run `npm ci`, `npm ci --prefix tools/tests` and `npm run build` before testing source changes. Compare generated files with `WEB-SHA256.txt` using `sha256sum -c WEB-SHA256.txt` before editing. Run `node --test tools/tests/*.test.mjs`. Use Playwright Chromium or set FF_CHROMIUM_PATH for browser tests. Run the full suite with `FF_TEST_JOBS=2 bash tools/run-tests.sh` and confirm the renderer and the two character models with the [render checks](HANDOFF-2.3.1.md#verification). The following commands are for isolating failures.

- `node tools/tests/all-modes.js` and `node tools/tests/menus.js title`
- `node tools/tests/web-build.js` and `node tools/tests/premiere.js`
- `node tools/tests/stick-camera.js` and `node tools/tests/replay-moments.js`
- `node tools/tests/intake.js` and `node tools/tests/menus.js report`
- `node tools/tests/rider-dialogue.js` and `node tools/tests/ride-sounds.js`
- `node tools/tests/reactions.js` and `node tools/tests/banter-ui.js`
- `node tools/tests/studio.js` and `node tools/tests/party.js`
- `node tools/tests/rescue-kit.js` and `node tools/tests/scenery.js`
- `node tools/tests/worlds.js`
- `node tools/tests/parks.js` and `node tools/tests/roadshow.js`
- `node tools/tests/double-take.js` and `node tools/tests/dispatch.js`
- `node tools/tests/bad-decisions.js` and `node tools/tests/overdrive.js`
- `node tools/tests/tv-week.js` and `node tools/tests/reel-tv.js`
- `node tools/tests/rescue-play.js`
- `node tools/tests/safety-guide.js`
- `node tools/tests/safety-route.js`
- `node tools/tests/safety-landing.js`
- `node tools/tests/menus.js`
- `node tools/tests/responsive-layout.js`
- `node tools/tests/first-crash-warm.js`

Prioritize real Safari and Chrome on a Retina Mac in motion, portrait clip export, large saves and restoring suspended 1.81 and 1.90 tours. Check whether a new player can discover the rescue, link three moves and play an invited challenge. Compare Parkade’s regular instructions with the Dispatch delivery and optional skill run. Document the device, mode and course for reported defects. Preserve existing local saves. No paid generation without the owner's approval.
