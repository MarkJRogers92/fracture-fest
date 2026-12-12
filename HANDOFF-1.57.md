# Fracture Fest 1.57 | Crash Circuit

**Released December 12, 2026.** Built as an outside candidate on 1.56 (`a2295df`), then reviewed, integrated, tested and published. The candidate's own notes follow; the integration record is at the end.

## Three stops, two bad decisions

Open **Crash Arcade → Circuit**. Choose a route, hit what you can, then decide whether to take another shot or keep the score. A boost choice banks that stop. Pick again after the second course. Both boosts apply on the last one.

| Route | Ride | First stop · +2,500 | Second stop · +5,000 | Final stop · +7,500 |
|---|---|---|---|---|
| Street Heat | Cart | Perfect bail at Civic Center | Land a trick at Drainpipe | Get three fractures at Freight Yard |
| Late Shift | Cart | One second airborne in the Parkade | Perfect bail at the car wash | Break a pane in the mall |
| Code Blue | Wheelchair | Break a pane in the mall | One second airborne at Civic Center | Land a trick at Mercy General |

- The first choice is Moon Day or Bouncy Castle. The second is Rocket Cart or Glass Bones. Try Moon Day and Rocket Cart on Street Heat to go sailing across the yard.
- A clean sweep adds another 10,000. Missing a goal never ends a tour. The ER report breaks out course points, the running total and the individual stops.
- A retry replaces the current stop. Completing the finale records the result immediately. You can retry that finale to improve it, run the whole tour again or exit. Exiting restores your ride, course and mutators.
- Each route keeps its highest score and most goals completed on a single tour. Those two records can come from different attempts. Circuit stars have no effect on unlocks. In-progress tours end when you leave or close the game.
- `src/59m-circuit.js` owns the routes and state. `src/00-head.html` contains the title illustration, entry button, dialog and responsive styles. `src/60-game.js` joins the existing Arcade run and report flow. `src/59g-dressing.js` suppresses player-placed obstacles during a tour. Circuit also suspends the selected stunt contract.
- Route bonuses stay out of the standard score and ghost records. The existing ride and mutator records still apply. `ff-circuit-v1` travels through the existing save transfer. No migration or changes to previous save keys.

## Three updated courses

**Civic Center Steps.** A street fair now sits below the steps. Look for the clock pavilion, striped stands and matching City Fest posters. The starting entrance has glazed doors, brass trim and a civic seal. Launch arrows give the top landing a clearer line. The title gets an illustrated runaway cart.

**Freight Yard.** A gantry carries a suspended container over a rail siding. Numbered bays, floor lettering, hazard stripes and painted cargo identify the lanes. Scout view three looks across the stacks to the crane. Six drums still move independently, each using the same combined mesh geometry.

**Drainpipe Skatepark.** The deck reads Drop, Bowl and Runout. The return bank follows the actual slope, with sunset and palm artwork, a bridge mural and storm drains along the course. Each loose tire now uses a single mesh.

These are original drawings and geometry built at course creation. Civic and Freight each pack the flat artwork into a single texture and draw it in one batch. Inset texture coordinates help prevent neighboring artwork from leaking into the edges at distance. Painted surfaces sit clear of their backing faces. No external downloads, paid assets, new physics obstacles or per-frame draw loops were added for the art.

| Geometry sample from development | 1.56 | 1.57 |
|---|---:|---:|
| Civic static meshes | 44 | 39 |
| Civic triangles | 219,984 | 223,176 |
| Freight non-skinned, non-instanced meshes | 291 | 263 |
| Freight triangles | 152,046 | 140,808 |
| Drainpipe tire meshes | 42 | 14 |
| Triangles per tire | 800 | 480 |

These counts cover the stated mesh sets on fixed test scenes. They differ from renderer calls and triangles across all passes. All 108 static collision shapes at Civic and 23 at Freight matched the original fixtures. The park retains the existing physical layout. In the scene tests 47 Civic panels shared one draw, as did 81 Freight panels. The camera-pan shadow test reported zero changed samples.

## Replay

- Select a moment to pause at the rider’s release, first flight apex, hardest impact or clearest X-ray. Only available events inside the chosen segment appear. The strip marks individual impacts. The frame buttons or comma and period step to the adjacent recorded poses.
- On small screens **More** opens speed, camera and export controls. Rotating while paused reframes the recorded rider. In one desktop-to-phone check the chest projected to x = 1.88 on a scale from −1 to +1. The corrected shot placed it inside the viewport.
- `src/57-replay.js` calculates event times once from the recording. A physics timer can diverge from recorded time during slow motion and hit-stop. The apex follows the pelvis on the first flight, ignoring later bounces. Best trick follows the replay currently selected, including a session best.
- On an actual Moon Day and Rocket Cart jump, the rider was 21 m from the camera and blended into the container stack. Sliding the camera through the course would risk clipping scenery. Director instead eases the lens in and out around a distant apex for up to 1.45 seconds on either side. In the 1280 × 720 sample the chest moved from (973, 317) to (723, 270). The greatest measured lens change was 0.393° per frame at 60 Hz in that sample. Wide view, trick orbit and Reduce motion retain their existing lenses.

## Fixes

- A slow scene scan could exhaust the 10 ms budget before any hidden objects were drawn. That left crash effects waiting until impact. `src/14-warm.js` always completes a first batch of up to 12 objects before checking whether there is time for more. A busy frame can now exceed the soft budget by one batch. The alternative of drawing everything up front would put more work on the loading screen.

- Dismissing the Gear Shop while trying on a visor could leave the preview active until the dialog’s queued close event. An immediate reopen could lose the next preview. Escape, Done and controller close now restore the saved outfit synchronously. A stale event ignores an already reopened shop. `src/54-gear.js` contains the fix. The browser test now closes and reopens within one task as well as checking Escape and Done.
- On phones, a second quick input could leave the shop invisible until another tap. The preview now listens to the next pointer press and key as soon as the opening click runs. The initiating press is already over. The listeners are removed when the shop closes. The regression tests the next tap and key before the next timer.
- A retry from aim could briefly show the old direction guide. It now starts hidden until the new aim guide is ready. Canceling a touch or disconnecting the controller during a charge resets the meter.
- Starting the tutorial during Daily Drill ends the drill. Its crosswind and progression no longer leak into the lesson.
- A large collection of ghosts could make a save fail to reimport. The combined ghost entry now uses the existing total limit. The 524,288-character limit still applies to every other entry. A 14-ghost transfer is covered. Very large saves remain subject to the overall 4,194,304-character limit and browser quota.

## Build

| File | 1.56 bytes | 1.57 bytes |
|---|---:|---:|
| Offline `index.html` | 14,849,042 | 14,883,446 |
| Web `dist/index.html` | 274,404 | 282,247 |
| Web `dist/game.js` | 1,697,186 | 1,723,747 |

The standalone file embeds the models, fonts, sounds and physics engine. The web build retains 12 models and 48 sounds. The project still supports both outputs from `npm run build`.

## Verification

- Added `circuit.js`, `skatepark-art.js` and `replay-moments.js`. Extended `look.js`, `input-transitions.js`, `daily-drill.js` and `save-transfer.js`. A fourth addition, `warm-budget.test.mjs`, forces a 14 ms scan with a 10 ms allowance. It failed with zero draws before the fix and now checks that all 26 objects warm once, in bounded batches. The new Circuit, replay, scene and input checks also started from failing cases. No acceptance requirement was removed. The friends-board test used to put two live WebGL scenes in one browser process group. During repeated timeouts the second player stalled at shader warm-up, before the friends feature could run. The test now launches two browsers to represent two devices. Both games stay live. All assertions, test flows, viewport sizes and timeout values remain intact. The wardrobe test and performance runner now accept the same optional Chromium path as the rest of the suite.
- The extra `handoff/tour-probe.cjs` supplies fixed results to the actual Circuit module. All twelve route and boost combinations scored 28,000 with three 1,000-point stops and a sweep, and 3,000 with all goals missed. It also checks record retention and a full storage quota. The browser test separately plays a real tour.
- The package includes desktop 1280 × 720 and emulated iPhone 13 captures. The desktop run used Street Heat, Moon Day and Rocket Cart. It finished with 92,876 points across the three stops.
- The full two-worker run took 62 minutes and 16 seconds. **58 of 61 passed together. All 61 have a passing result after targeted reruns.** There was no second end-to-end run after the final shop fixes. The package preserves the original `handoff/summary.txt`, results by script and build hashes in `handoff/verification.txt`, and individual logs.
  - **First crash.** The concurrent test found seven fresh shader programs on the skatepark. Repeating the unmodified check in isolation found zero on all seven courses, including the park. The slow-scan regression checks forward progress. Extremely busy systems can still reach a crash before every program has warmed.
  - **Friends board.** The second page on one software renderer took 182.4 s to reach Ready, exceeding the 180 s limit. The two-browser test passed sharing, validation, changing ranks, updates and removal without increasing that limit. This leaves a known slowdown when two live titles share a software renderer.
  - **Wardrobe.** The first pass caught the Escape race. Fixing it exposed the quick-tap race further along in the test. The corrected version passed the original cases and the extra synchronous checks. All 38 unit cases passed again.
- On the final game the web-build check and the offline regression passed. The latter played 22 base runs plus a Daily Shift, with no HTTP requests or browser errors. A clean checkout of the stated base plus the text patch rebuilt the offline and web artifacts byte for byte.
- Other checks covered controller transitions, transfer between two save contexts, guard tickets, mall glass and announcements, shadow stability under a pan and layouts down to 320 px wide. A landscape half-speed export ended at 9.287 s for video and 9.313 s for audio. The 720 × 1280 early-stop sample ended at 0.915 and 0.908 s. Both passed the export assertions. The separately provided replay preview is a compatibility transcode of the landscape export.

### Frame time

The reference above is the offline file shipped with 1.56. The comparison used `tools/perf-compare.js`, iPhone 13 emulation in headless Chromium, Performance quality, Classic rider, 120 painted mid-crash frames per round. Both builds ran four times on Civic Center. The table averages rounds 1 through 3. Round zero is excluded as a warm-up.

| Civic Center Steps | 1.56 | 1.57 |
|---|---:|---:|
| Mean frame time | 10.83 ms | 10.77 ms |
| Median | 7.77 ms | 7.90 ms |
| 95th percentile | 23.23 ms | 24.03 ms |
| Frames over 33 ms, out of 360 | 10 | 11 |
| Draw calls on the sampled last frames | 274.3 | 276.7 |

The mean changed by −0.6%, within the 10% budget and within software-rendering noise. The 95th percentile edged up by 0.8 ms. These are measurements of game work in this harness. They cannot predict sustained phone FPS. See `handoff/performance-plaza.jsonl` for all eight samples.

Only Civic Center was timed directly. Freight Yard and the skatepark have geometry counts above.

## Still to check on hardware

These need a real phone or controller; no physical handset or console controller was used, by the candidate or in integration.

1. On a phone: a long jump in Director, rotating while paused, and the event controls.
2. Carried over: a mall glass break, both PA caption orientations, a Parkade crash, and the guard's ticket through to the SECURITY row.
3. Before retuning boosts, compare repeat runs and goal difficulty. The short tour deliberately needs no new currency or skill tree. Resuming a tour mid-way is deferred. The phone security camera is unchanged.

## Integration and publish

- **Base:** the branch head was still 1.56 (`a2295df`), so nothing newer needed preserving. The source patch applied cleanly with `git apply --index` and had no whitespace errors.
- **Rebuild:** building here reproduced the candidate's `index.html`, `dist/index.html` and `dist/game.js` byte for byte. Those hashes also match the attached offline file and the kit's `dist/`. The `handoff/` evidence folder named above (logs, captures, `performance-plaza.jsonl`) stayed in the candidate's release kit and is not in the repository.
- **Review:**
  - **Existing tests:** the changes only add checks. The friends-board test now runs two separate browsers, with the same flow, timeouts and assertions; the reason is given in its header.
  - **Network:** the new code makes no network calls; the venue art is drawn at course creation.
  - **1.56 work kept:** the guard's ticket is still hidden in the replay, and on the Freight Yard stop of a tour the guard still walked over to the rider, as in a normal Arcade run.
  - **No changes needed:** nothing in the review called for a change, so 1.57 ships as the candidate built it.
- **Full suite:** 61 tests, 0 failed, in one run with 3 parallel jobs and no reruns. That covers the 57 from 1.56 plus `circuit`, `replay-moments`, `skatepark-art` and `warm-budget`. `first-crash-warm`, `friends-board` and `wardrobe`, the three that needed reruns in the candidate's own run, all passed first time here.
- **Screenshots:** desktop 1280×720 and iPhone 13, with no console errors on either. They covered:
  - the Circuit menu;
  - a full Street Heat tour (Moon Day, then Rocket Cart), with its aim hints, boost pick and final report with the tour splits;
  - the refreshed Civic Center and Freight Yard;
  - the replay with the Lift, Hit and X-ray jumps.

  The layouts fit on both, and the boost cards and the report's splits read clearly on the phone.
- **Web build:** with `dist/` served over HTTP, the page reports 1.57.0. A Street Heat tour starts on Civic Center and reaches the report with its tour section. There were no missing files, no errors and no requests to other hosts.
- **Speed:** `tools/perf-compare.js`, 1.56 against 1.57, on the three refreshed courses. It ran on an emulated iPhone 13 at the Performance setting with 120 painted mid-crash frames, taking the average of rounds 1–3 of 4. 1.57 is as fast or slightly faster on all three, within software-rendering noise, so it is well inside the +10% budget.

  | Course | 1.56 mean | 1.57 mean | p95 (1.56 → 1.57) | Frames over 33 ms | Draw calls | Triangles |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: |
  | Civic Center Steps | 9.2 ms | 8.3 ms | 18.3 → 16.7 ms | 1 → 1 | 274 → 278 | 336k → 338k |
  | Freight Yard | 7.9 ms | 7.5 ms | 12.2 → 11.1 ms | 1 → 1–2 | 304 → 293 | 193k → 184k |
  | Drainpipe Skatepark | 7.9 ms | 7.3 ms | 12.7 → 11.3 ms | 0–1 → 0–1 | 252 → 250 | 201k → 199k |
- **Published:** version `1797061741-3cb6`, over `1797047635-1af3` (1.56), on December 12, 2026. It was a patch of 2 files; the other 73 files are unchanged from 1.56. The artifact still has 75 files and is still public at https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7.
  - **Live check:** the artifact viewer's own scripts are blocked by this session's network settings, so the live page could not be opened from here. Instead, the live files' hashes were compared with the tested build:

| File | sha256 (published = `dist/`) |
|---|---|
| index.html | `4861e56620f148f5f861dfbc6bbbd55f184965d535de7fd87fd2c87960f59f97` |
| game.js | `852013c09931882b7fc952cc278b11e52aa7a150978601188806ce95009412f0` |
