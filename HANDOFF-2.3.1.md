# Fracture Fest 2.3.1 · Riders and ramps

This patch builds on 2.3.0 (`3bba669`). It keeps the same 339 web paths. Only `dist/game.js` and `dist/index.html` changed. The offline build is also rebuilt. No save keys, formats, recordings or scoring rules changed.

## Player changes

- The Shaggy and Patient face hooks end with a newline before Three.js starts its fragment shader. The original joined directive made the entire material fail to compile.
- The cart can skip across the curved launch chute without ejecting the rider. The exception only applies before the lip, in the launch lane, moving forward and within roll and pitch limits. A chute landing can be absorbed. Rail and prop hits still count. The orange cue also accounts for the front axle reaching the kicker first. The late cutoff stays put.
- Shop windows in Final Sale Mall keep their lighting registration through the label material clone. Emissive intensity moves from 0.22 by day to 0.62 at dusk.
- The Overdrive banner waits until the first run on a new profile. A saved tour still gets its shortcut. All modes has Overdrive from the start. The tab now has an inline icon.

## Verification

The two independent checks below cover different failure modes. Use both for release reviews.

1. Run `npm ci`, `npm ci --prefix tools/tests`, `npm run build`, `sha256sum -c WEB-SHA256.txt` and `node --test tools/tests/*.test.mjs`.
2. On Linux with Mesa EGL, GLES 3, NumPy and Pillow, run `node tools/tests/rider-program.mjs | FF_SHOTS=/tmp/ff-render python3 tools/tests/rider-render.py`. This compiles and links the assembled Three.js shaders including the face, rim, lighting, skin and wear hooks. It renders both shipped models in bind pose and checks face pixels. The images use test lighting. Removing the newline reproduced the preprocessor error.
3. Install Chromium with `npx --prefix tools/tests playwright install --with-deps chromium` or set FF_CHROMIUM_PATH. Run `FF_TEST_JOBS=2 bash tools/run-tests.sh` and inspect tools/test-results/summary.txt. The CI workflow runs the native renderer and full suite. The patient test requires a working WebGL 2 context. The first-crash test monitors program creation on all 26 courses.
4. For a quick check use `node tools/tests/bail-window.js`. It measures every course at 40%, 70% and 100%, attempts a timed bail at full power on each and checks a late press on the plaza. Mercy General uses the wheelchair.

### Results for this build

- All 174 unit tests passed. The two builds matched for the offline HTML and every web hash. Both models passed native rendering.
- Chrome ran real Rapier physics and DOM checks with GPU drawing disabled on an isolated test origin. All 78 cue windows passed at 0.35–0.57 seconds, with all 26 full-power presses scored as perfect. The plaza reported a 0.11 s late press. At full power Bulk Barn, Superstore and Village measured 0.50 s, Trampoline, Furniture and Studio 0.52 s, and Royal 0.53 s.
- The seeded hands-first plaza backflip hit at 83% power. The tailbone backflip hit at 85%. Feet and knees hit in the yard. A deliberate miss paid zero. The hands fixture now uses 83%.
- Verified Aftertouch in Score breakdown, Security, First Admission and the Daily Shift path. Adapted older tests for the All modes drawer, report headings, the venue tag, multiple bonus rows and the changing course list. Excluded the browser-only helper from the Node runner.
- The managed browser could not create a WebGL context. Full Chromium suite status remains unknown. Recheck the edited browser cases including Set Dressing, achievement interactions, circuit exits, first-crash warmup and Friends with WebGL. Physical Safari, controller, clip export, old tour restores and updated draw counts are outstanding. The native test covers the models in isolation.

## Source history

The development ZIP includes Fracture-Fest-2.x.bundle alongside the project folder. To recover the history run `git clone -b review/2.3.1 Fracture-Fest-2.x.bundle ff-history`. The first commit is the recovered 1.80 package. Check out `3bba669` in a separate worktree to compare with the previous release. The [public release branch](https://github.com/MarkJRogers92/fracture-fest/tree/gpt/2.3.1) includes 2.3.0 and 2.3.1 as separate snapshots based on 1.71.1. The bundle preserves the original local commit IDs. Run `npm ci` and `npm run build` to generate the standalone HTML from the release branch.
