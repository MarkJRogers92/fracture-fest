# Fracture Fest 1.12 — handoff

This builds on 1.11 (see `HANDOFF-1.11.md`). Build with `npm ci` and `./build.sh` as before. This release covers first impressions (splash, title, menus, tutorial), game feel (crash camera, rumble, reactions, report) and the first part of the long-running depth goal (Career, clip export).

## 1. Splash and loading (`src/00-head.html`, `tools/build.mjs`, end of `src/60-game.js`)

- **Markup.** `#loading` is now the splash:
  - the logo (letters drop in, FEST slams down, a crack line draws)
  - a progress bar `#boot-bar`
  - a step label `#boot-step`
  - rotating tips `#boot-tip`
  - the gate prompt `#boot-go`
- **Boot hook.** An inline script defines `window.__boot(p, label)` and the tip timer `window.__tipTimer`.
- **Progress from the build.** `tools/build.mjs` prepends `__bootStep(p, label)` and inserts `await __bootStep(...)` before the first source file with each label in `bootLabels` (keyed by the two-digit file prefix).
  - Each step yields with `requestAnimationFrame` or a 60 ms timeout, whichever comes first, so the bar paints even in a background tab.
  - New source files only need a label if they should get their own step.
- **Shader warm-up.** At the end of `60-game`: `renderer.compile(scene, camera)` and one `composer.render`.
- **Gate.** Shown after at least 1.9 s. Any key, pointer or controller button (`G.splash` / `G.splashDismiss`, checked first in `pollGamepad`) does three things:
  - starts the audio, the same way as `begin()`
  - plays `UI.sound('start')`
  - fades the splash and slides the title menu in (`#title.enter`)
- **Skipping.** `navigator.webdriver` or `?nointro` skips the gate. Automated tests therefore behave as before.

## 2. Title screen idle rider (`src/60-game.js`)

- **Pose.** `idlePose(t)` builds `IDLE_POSE` each frame from `SEAT_POSE`, with:
  - arms resting forward (`IDLE_ARMS`)
  - breathing chest and a drifting head with glances
  - a right-hand wave every 9 s
  - left-hand drumming
- **Applied** in `update()` through `poseRiderInCart(0, idlePose(simClock))` while the state is `title`. It is off with Reduce motion.
- **Camera.** The title camera is now a three-quarter close-up.
  - The yaw comes from the cart's heading + 0.78. The target is shifted 1.35 m along the camera's right vector, so the rider sits to the right of the menu panel.
  - On narrow screens there is no shift and the camera pulls back.
  - A course can adjust it with an optional `titleCamera(target)` returning `{yaw, pitch, dist}`. No course uses this yet.

## 3. Menus: sounds, feedback, controller navigation (`src/58b-ui.js`, new)

- **Sounds.** `UI.sound(kind)` plays short synth sounds on `AU.dry`, so slow motion never muffles them. Kinds:
  - hover, click, toggle, back, open, close
  - start, tick, stamp, record, step, deny
- **Automatic feedback.** Delegated listeners give every button hover, click and toggle sounds.
  - `data-silent` on a button opts it out.
  - `.back` or `data-back` plays the back sound.
- **Controller navigation.**
  - `UI.pad(pad, pressed, just)` handles the d-pad and stick, with a held direction repeating after 360 ms, then every 105 ms.
  - `UI.press()` presses the focused control.
  - `UI.container()` picks the active screen: an open dialog, then a modal tutorial card, then `#report`, then `#title`.
  - Movement is spatial (edge distance plus centre offset).
  - Left and right adjust a focused select or slider.
  - `UI.arrive(root)` focuses the screen's `[data-pad-default]` element, else its `.btn`, when a controller user lands on it.
  - `body.pad-nav` turns on the yellow focus ring. It is set on controller input and cleared on mouse movement.
- **`pollGamepad` routing**, in order:
  1. splash
  2. Gear Shop (B closes; `Gear.close()` is new)
  3. pause dialog (B is `pauseBack()`)
  4. title and report, where the gameplay bindings were rearranged:
     - Start begins the run
     - Back or Y opens Settings
     - X switches mode
     - LB and RB change the contract
     - B on the report goes back to the courses
  5. in a run: as before

## 4. Pause menu (`src/00-head.html`, `src/60-game.js`)

- **Panes.** `#pause` has three panes: `#pause-main`, `#pause-settings` and `#pause-help` (a controls table).
  - `showPausePane(name)` switches between them. `openSettings(pane)` opens the dialog.
  - From the title it opens straight onto Settings, and Back says Done.
  - Esc in a sub-pane goes back to the main pane (the `cancel` handler).
- **New buttons.**
  - `pm-restart`
  - `pm-settings`
  - `pm-controls`
  - `pm-tutorial`: Play the tutorial, or Skip tutorial while one is running
- **New setting.** `rumble` (Controller rumble).

## 5. Guided tutorial (`src/59e-tutorial.js`, new)

- **When it starts.** On the first `begin()`, when there is no `ff-tutorial-v1` and none of the returning-player keys (`ff-best-v2`, course, safety or ghost records). It forces Crash Arcade, the cart and Civic Center Steps.
- **Steps.** `Tutorial.update(dt)` runs from `frame()` (so it also runs on the report) and moves through:
  - `charge` → `roll` → `bail` (when `canHuck()`) → `flipWait` → `flip` (when airborne) → `air` → `crash`
  - then on the report, a modal card with **Next: Safety Trials**
  - then `aim2` → `fall` → `brace` (when `Aerial.landIn() < 0.6`, new in the Aerial API) → `land` → `done`
- **Slowing time.** Steps with `slow` ease `Tutorial.scale()` down, and `update()` clamps `G.timeScale` to it. Doing the action lets time run again.
- **Restart.** `Tutorial.onStart()` (from `startRun`) re-shows the first card of the current part.
- **Ending.** Quitting to courses ends it. `finish()` saves `done`.
- **Tests.** Skipped under `navigator.webdriver` or `?nointro` unless `?tutorial` is in the address.

## 6. Crash camera, hit-pause, rumble (`src/60-game.js`)

- **Crash cut.** `crashCut(part, dur)` runs on an x-ray break that is at least 15% harder than the run's previous cut (`RUN.cutV`).
  - It sets `G.cut`. `updateCamera` snaps (the `fresh` frame), then holds a low side close-up between the hurt part and the chest: dist 2.6, FOV 34, yaw ±1.35 rad from the heading.
- **Zoom punch.** `G.fovKick` gives a quick zoom on other breaks (7 for a tier 4 break during the x-ray cooldown, 5 for tier 3). It is off with Reduce motion.
- **Chase lag.** The chase camera's target damping is 3.4 in ragdoll (was 5).
- **Hit-pause.** 0.12 s on an x-ray break, 0.09 s on other tier 4 breaks, 0.05 s on other slow-motion hits.
- **Rumble.** `rumble(strong, weak, ms)` uses `vibrationActuator.playEffect('dual-rumble')`.
  - Every hit over 2.5 rumbles, scaled by speed.
  - Breaks rumble at full strength.
  - Report stamps give a small kick.

## 7. Settle reactions (`src/60-game.js`)

- **Choosing a reaction.** `startReaction()` runs when the ragdoll settles and picks:
  - `ko`: knocked out
  - `daze`: no tier 2+ injury; head shake and thumbs-up
  - `crawl`: worst injury is a tier 4+ leg break and fewer than 2 arm breaks; 70% chance
  - `clutch`: everything else
- **Applying it.** `settleReaction(h)` applies soft springs and torques for about 3 s:
  - `reachToward(part, x, y, z, gain, scale)` is a spring with damping and partial gravity compensation.
  - Rocking is a torque about the chest's long axis.
  - The crawl alternates hand reaches with pulls on the chest and pelvis.
- **Safety.** The measured hand speeds stay under the injury thresholds, so reactions never add diagnoses (checked in testing).
- **Report timing.** The report waits 2.6 s after settling (1.6 s for a KO). Space or A skips to it after 0.35 s.

## 8. Report flourish (`src/60-game.js`, styles in `00-head.html`)

- **`reportFlourish({ value, format, stamp, tone, record })`** does four things:
  1. counts the first `.totals .big` up, with an eased cubic and ticks
  2. staggers the `.inj .row` reveal
  3. after the count, appends `.rstamp`, with a board thud and rumble
  4. after that, adds `.record-banner`
- **Arcade.** The stamp is `arcadeVerdict(total)`. The banner appears only when a previous best existed: `finishCourseRun` now also returns `previous`.
- **Safety.** The stamp is the medal or NOT PASSED. The banner is for a new medal or a personal best.

## 9. Replay clip export (`src/57-replay.js`, `src/50-injury.js`)

- **Recording.** `● Save clip` (or RB on a controller) seeks to the selection's start, plays it, and records:
  - a 2D canvas copy of each rendered frame, drawn by `Replay.captureFrame()` right after `composer.render()` in `frame()`, with a watermark
  - `AU.streamTap()`, a `MediaStreamAudioDestinationNode` on the final compressor (`AU.master`)
- **Format.** MP4 (H.264 if possible) where the browser supports it, else WebM. Width is capped at 1280. The recording stops at the end of the selection, and the file downloads as `fracture-fest-<course>-<score>.<ext>`.
- **Cancelling.** Closing the replay or pressing Stop cancels.

## 10. Career (`src/55d-career.js`, new)

- **Contracts.** `CONTRACTS` holds 24 entries `{ch, id, name, brief, mode, course, ride, goals[3], mutators?}`.
  - Goal helpers: `score`, `medal`, `air`, `breaks`, `tricks`, `injuries`, `condition`, `huck`, `concussed`, `feetFirst`, `perfectBrace`, `both`.
  - Each goal tests a context `{safety, total, run, result, condition}`.
- **Chapters.** Chapters open at 0, 9, 22 and 38 stars.
- **Stars.** One star per goal met. A contract keeps its best, stored in `ff-career-v1` as `{stars, pick}`.
- **Rewards.**
  - Each new star pays 8 Gear credits through `Gear.grant`.
  - Career paints in `Unlocks.PAINTS` have `career: N` and unlock from `Career.stars()`. They are left out of the Arcade star reward list.
- **Title.** Career is a view (`Career.viewing`). The mode picker's Career button calls `chooseMode('career')`, which renders `#career-board` and hides the ride, course and goals pickers.
- **Starting a contract.** `Career.start()` sets the mode with `chooseMode(mode, true)`, which keeps the career active. It also sets the ride and course (forced, so locked Safety stages work) and calls `Mutators.force(contract.mutators ?? [])`.
- **Report.** `Career.finish(ctx)` returns the result section, the gained stars and the next open contract. `bindCareerReport` wires the buttons.
- **Leaving.** `openCoursePicker` calls `Career.leave()`, which also clears the forced mutators. Choosing Arcade or Safety leaves the career view.

## Testing notes

- **Test scripts** (Playwright with swiftshader, against `python3 -m http.server 8038`):
  - full regression, all modes, rides, courses and Daily: no errors
  - `splash.js` (launch with `--disable-blink-features=AutomationControlled` to see the gate)
  - `titlecams.js`
  - `tuttest.js` (needs `?tutorial` now)
  - `padtest.js`: a fake gamepad through `navigator.getGamepads`
  - `reacttest.js` and `reactmeasure.js`
  - `reportshot.js`
  - `cliptest.js`: the file is checked with ffprobe
  - `careertest.js`
- **Headless timing.** Headless rendering is slow, so real-time features (count-up, clip length) run longer in tests than in a browser.
- **Still open from the long-running list:** rider customisation (Meshy parts), more rides (hospital bed, mobility scooter, office chair), more courses and a sandbox, and Career season 2.
