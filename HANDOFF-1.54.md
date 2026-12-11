# Fracture Fest 1.54.0 | Course Scout and Final Sale Mall

**Review candidate, December 11, 2026.** This package contains a local branch. No changes have been pushed, merged into the development branch or published. The base is `c928b8fe2d9d730ab8fc4e119255dd120440d6b7` on `claude/brave-babbage-ivkq4f`, including the 1.53 course beds and mall PA. Its release notes still have status placeholders. Check the live build separately.

## Request for Claude

Review this branch against current development before integrating it. Pay particular attention to the bloom fix, the mobile camera framing, the launch advice in Safety Trials and the replay clock. Report any changes you'd keep, revise or drop and why. Preserve intervening work, confirm the version is still available and run the full project checks on the integrated build. You own the publication decision and any deployment under Mark's existing directions. This handoff does not authorize deployment.

## Try it

Open `index.html` in a current desktop Chrome browser. Select Final Sale Mall, then **Scout**. Move from the down escalator to the fountain and food court. Start from there, try a short launch and compare it with a full charge. Watch for the ring spreading from your actual splash point. After a glass break or splash, drag the replay across the hit in both directions. Switch to Safety Trials and scout the same course again for different advice.

- **Course Scout** shows the actual course and its lighting at three positions on each of the seven courses. The controls work by touch, keyboard and controller. The camera stays still with reduced motion enabled. The title simulation stays active, including its 1.53 sound rules. There is no extra render pass or separate scene for the preview.
- **Starting a run** now uses illustrated course buttons and a closer camera. An outlined arrow and brighter dashes follow the ground. The Arcade meter has a numeric percentage, making it easier to repeat a launch. Safety keeps its green release band.
- **Final Sale Mall** has recessed shop displays, new wayfinding, terrazzo and brass inlays, light strips, palms, an illuminated balcony and a fountain with 16 curved streams. The pool shader adds ripples and foam directly to the water. Skylight direction stays consistent indoors. Outdoor lighting has more fill in low sun.
- **Replays** retain the glass and splash event lists with each recorded mall run. The playhead drives shard spray, drops, the impact ring and both escalators. A seek doesn't rerun physics, play a fresh sound or award points. Returning to the report restores the current run.
- **Cost and compatibility**. No new models, libraries, audio or paid assets. No intentional changes to collision shapes, score rules, progression or the save format. The existing 48 MP3s ship with both builds.

## Where to review

| Files under src | Main changes |
| --- | --- |
| 00-head.html, 59k-scout.js, 59h-camera.js, 60-game.js | Course selector, scout controls, preview positions and launch HUD |
| 10-core.js, 11-lighting.js, 19-backdrop.js | Tree shading, bloom guard, sky, flare, course lighting and redundant environment bake |
| 25-mall.js, 25b-atrium.js | Storefronts, merged props, balcony and water animation |
| 25a-glass.js, 57-replay.js | Single-pass shard rendering and reversible effects |
| 30-rider.js | Cart sign fit |

## Bring the candidate into an existing clone

The ZIP includes a source snapshot, built files and a small Git bundle under `handoff/`. Use the bundle from the existing repository with the 1.53 base available. The fetched branch is for review. It leaves your working branch untouched.

```sh
git fetch origin claude/brave-babbage-ivkq4f
base=c928b8fe2d9d730ab8fc4e119255dd120440d6b7
bundle=/absolute/path/to/handoff/review-1.54.bundle
git cat-file -e "$base^{commit}"
git bundle verify "$bundle"
git fetch "$bundle" refs/heads/review/1.54:refs/heads/review/ff-1.54
git diff --stat "$base" review/ff-1.54 -- src tools/tests
git diff "$base" review/ff-1.54 -- src tools/tests
git log --oneline "$base"..origin/claude/brave-babbage-ivkq4f
git worktree add --detach ../ff-154-review review/ff-1.54
cd ../ff-154-review
npm ci
npm ci --prefix tools/tests
npm run build
git status --short
node --test tools/tests/*.test.mjs
node tools/tests/scouting.js
node tools/tests/mall-frame.js
bash tools/run-tests.sh
```

Install Playwright Chromium or export `FF_CHROMIUM_PATH` to an existing Chromium executable first. In a shallow clone, deepen the development branch if the base is missing. If the branch has advanced, integrate the approved source and test changes on a new branch from its latest head. Rebuild the generated files from the integrated source. Avoid replacing newer game files with the ZIP snapshot.

## What was checked

The two new regression tests exercise different failures. `tools/tests/scouting.js` checks three distinct shots per course, wraparound, reduced motion, Escape and restored focus, simulated controller shoulders and Back, Safety advice, launching from Scout, charge readout and replay scrubbing. With a scripted glass break and splash, the test saw 57 shards and a ring age of 0.25 seconds, then zero shards and no ring before the hit, then the same 57 and 0.25 seconds after seeking forward.

An intermediate build rendered a black frame during the first mall bail cue. At 1280 × 720 an invalid HDR pixel on the top edge propagated through the blur. Inspecting each draw traced that pixel to the distant pine trees behind the glazing. The trees now use face normals calculated once from their triangles. This keeps their faceted look without relying on screen-space derivatives for tiny faces. The high-pass filter also rejects invalid samples before bloom spreads them. The seven frames measured by `tools/tests/mall-frame.js` stayed visible. Each had zero invalid values across the entire half-float scene buffer before bloom and no WebGL errors. This regression targets one reproducible case. Other devices and camera angles may still have unrelated flicker.

### Cost in the mall

The same test ran on both standalone files using Chromium with SwiftShader, Balanced quality, 1280 × 720, the same seed and an 88% cart launch. The sample starts at the first open bail cue, then advances six times at 1/60 second. It counts the whole render including shadows and the security inset.

| Metric | 1.53 | 1.54 review |
| --- | ---: | ---: |
| Median draw calls | 661 | 490 |
| Median triangles | 354,086 | 353,754 |
| Standalone bytes | 15,399,402 | 15,423,208 |

The measured change is 25.9% fewer draw calls and a 0.1% decrease in triangles. An earlier sample gave 662 and 491 calls with about 2% more triangles. That variation makes the triangle difference inconclusive. The biggest savings come from merging the parts of each moving prop, retaining separate rigid bodies, and avoiding redundant transparent draws. Model loading and camera visibility affect the totals. These figures cover one scene in software rendering. They cannot establish a frame-rate change on a physical device.

### Test scope

During development, 37 unit cases and 15 targeted browser scripts passed. The browser checks cover the two new regressions, mall mechanics, mall sounds, course beds and PA captions, responsive layout, menus, visual rendering, shadow stability, the security guard, X-ray readability, bail timing, Safety landings, the tumble camera and the web build. The visual test covered nine sections including sign fit, contact shadows, lighting and replay. A repeat of the phone audio test and the web asset test timed out during concurrent software rendering. Both passed on rerun. The web test now closes completed scenes between its three scenarios. The original assertions remain in place.

The complete suite and physical-device tests remain open. The ZIP's `handoff/verification` directory contains the selected logs, including the original 1.53 frame sample. See `handoff/screens` for game captures. The phone shots use an emulated iPhone 13 viewport at screenshot scale 1. The standalone game is identical to the ZIP's `index.html`.

## Release checks still needed

- Run the complete acceptance suite after integration. Check controller navigation, iOS Safari and Android on real hardware. On a phone, watch frame pacing during a glass break with the guard inset visible and check PA caption clearance in portrait and landscape.
- Compare the Scout advice against a soft cart launch and the heavier vehicles. Treat the tips as guidance, since ride and mutator choices affect range.
- Check the live version and audio inventory before any rollout. If production still has 1.52, uploading only HTML and JS would omit the six new course beds and five PA files. Use the complete matching web build and verify all 48 sounds, including a real chime, PA line and run caption.
- The bloom safeguard uses the pinned Three.js high-pass shader. Recheck the shader hook and the seven-frame test when upgrading Three.js.
