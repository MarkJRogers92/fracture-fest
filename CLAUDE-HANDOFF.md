> **Archived review.** Use [the shared project instructions](AGENTS.md) for the current source and release process.

# Fracture Fest 1.2 — Claude handoff

**This document describes the historical 1.2 build.** For the current project, start with [HANDOFF.md](HANDOFF.md).

## Original instructions for 1.2

Use **Fracture-Fest-Source.zip** as the starting point. Unzip it into an isolated directory, open the included `index.html` in Chrome, and play one Crash Arcade run and one Safety Trial before editing. The source archive is portable. It includes the exact playable build, source modules, build tools, and the supplied Shaggy rider model.

Fracture Fest is an offline physics game about launching a rider in a shopping cart. Crash Arcade rewards dramatic crashes and route-specific stunts. Safety Trials rewards getting the rider to a checkpoint with minimal damage. Both modes share the same physics and courses.

The current build covers Civic Center Steps, Freight Yard, and Drainpipe Skatepark. Keep the two modes distinctive, protect local saves, and preserve touch controls throughout future work.

## What changed in 1.2

- **Air guidance.** After leaving the cart, directions steer the rider relative to the launch heading. Hold Space again in Arcade to roll and flail, or hold Space in Safety to brace and steady the torso. Steering and flailing share a limited air-control reserve. Safety also has its own brace reserve.
- **Landing guide.** The world-space ring estimates a terrain touchdown from the chest’s current position and velocity. It updates while you steer. Replay shows the recorded controls and remaining reserve during active aerial frames.
- **Impact presentation.** Hard hits have heavier layered audio. Severe unbraced hits can produce brief stylized blood flecks and ground marks. Standard impact effects remove those accents, and reduced motion suppresses spray. Impact data is reconstructed during replay and cleans up on restart.
- **Arcade progression.** Two optional contracts per course offer steering or flail targets, surface targets, and individual payouts. Contract payouts affect the report total. Course records and session-best replay selection use the base course score.
- **Safety progression.** The free Agile, Balanced, and Armored kits trade aerial steering authority for raw impact protection before purchased gear. Circuit medals show on the course menu. A complete medal circuit awards 40 credits, and all Gold awards another 70. Both rewards are one-time. Existing medals, wallet balances, and purchased gear remain compatible.

## Controls and reliable routes

| Stage | Keyboard | Standard gamepad | Touch |
| --- | --- | --- | --- |
| Aim or lean the cart | Left/right or A/D | Left stick or D-pad | Left/right |
| Charge and launch | Hold and release Space | Hold and release bottom face button | Hold and release Charge |
| Arcade bail | Tap Space | Tap bottom face button | Bail |
| Guide in flight | Arrows or WASD | Left stick or D-pad | Four direction buttons |
| Arcade flail in flight | Hold Space again | Hold bottom face button again | Flail |
| Safety brace | Hold Space | Hold bottom face button | Brace |
| Safety brake on the approach | Hold Shift | Left trigger | Brake |

To get a predictable Arcade flight, launch at roughly 90% power and bail inside the yellow timing window. Re-press Space after leaving the cart, then add direction. On Safety, a straight launch near 60% with a late brace is a useful starting point on the plaza and dock. For the final Skatepark trial, aim for the green runoff and avoid braking so early that you stop short of the checkpoint.

The aim and air basis use track heading. Viewed from the default chase camera, screen right maps toward negative world X on a straight launch. Positive fore/aft input moves down the course.

## Where to work

| File | Responsibility |
| --- | --- |
| `src/20-level.js`, `src/21-skatepark.js` | Course descriptors, scenery, props, ramp meshes, static collision geometry, and ground-height estimates |
| `src/30-rider.js`, `src/35-meshy-rider.js` | Classic rider and cart, pose data, and Shaggy’s skin bound to the current physics parts |
| `src/40-physics.js`, `src/50-injury.js` | Rapier world and rider joints, contact-driven injury and scoring data, and base audio |
| `src/54-gear.js`, `src/55-missions.js`, `src/55a-contracts.js`, `src/56-safety.js` | Gear/loadouts, Arcade challenges and contracts, Safety gates/medals, and save migration |
| `src/57-replay.js`, `src/58-feedback.js`, `src/59-aerial.js` | Replay snapshots and scrub, impact sound/debris, aerial mechanics and landing guide |
| `src/00-head.html`, `src/60-game.js` | Menu and HUD, input, run states, mode integration, timing, camera, and reports |
| `tools/build.mjs`, `tools/balance-harness.js` | Single-file bundling and console-driven physics runs |

The build concatenates source modules in filename order, then bundles the renderer, Rapier, fonts, and GLB into one HTML file. Keep initialization order in mind when introducing a source module. Keep edits under `src/` so a rebuild reproduces them.

Air control belongs to the fixed physics substep. Its eligibility uses recent Rapier contact events and chest clearance. The same recorded `Aerial.read()` values feed replay. Store records under their current `ff-` keys, with optional fields or migrations for additions. Use `finishCourseRun` with a pre-contract score to keep old records comparable. Gear campaign claims persist with the wallet.

## Build and verify

```sh
npm ci
./build.sh
python3 -m http.server 8038 --bind 127.0.0.1
```

Open `http://127.0.0.1:8038/`. The release `index.html` also works as a standalone offline file in desktop Chrome. Use a fresh private profile when testing destructive save fixtures.

For quick physics comparisons, evaluate `tools/balance-harness.js` in the browser console, then call:

```js
runOnce(0.9, { course: 'plaza', perfectBail: true })
runOnce(0.9, {
  course: 'plaza',
  perfectBail: true,
  airKeys: ['ArrowRight', 'ArrowUp'],
  flail: true,
  airSeconds: 0.65
})
```

Inspect `window.FF` for current state, the Rapier world, rider rigid bodies, contacts, Aerial values, gear, and replay. `FF.advance(seconds, fps, false)` advances mechanics without rendering on each call. `FF.advance(0, 60)` draws the current frame.

Verification completed for 1.2:

- Chromium physics pass compared neutral, right, left-and-forward, and flail inputs at the same launch. The tested right steer moved the rider roughly 1.8 m sideways in the first 0.65 s. The estimated touchdown shifted by roughly 6.8 m, and flailing increased torso rotation.
- Chromium exercised all courses, replay telemetry, disabling the landing guide, Safety bracing with air steering, and an Agile kit switch.
- All six contracts cleared in live simulations. Checked restored choices and clears after reload, and verified that payouts leave the saved course score comparable.
- Tested gear/medal migration, one-time milestone awards, graphic and standard impact rendering, replay seek, and narrow-screen layouts.

## Known limits

- The landing estimate uses course height samples. Rails, carts, barrels, and airborne limb contact can lead to earlier impacts.
- Mouse, keyboard, and emulated touch are practical automated checks. Physical controllers still benefit from a hands-on test, particularly analog diagonals and the trigger in Safety.
- Replays retain the current run and per-course session best. Permanent replay exports would need an explicit file format.
- Shaggy uses a baked face. Classic has animated expressions and bruise decals. Both share the original physics/X-ray rig.

## Priorities for the next pass

1. **Make replays easier to compare.** Prototype a local best-run ghost for route lines and landing markers before considering export. Record the course ID, build format version, transforms, and control samples in an explicitly versioned schema.
2. **Add a cart that changes the controls.** Prototype one alternate chassis with different steering response, turn inertia, and tipping behavior. Tune it on the existing three routes before adding more vehicles. Use the same injury and report systems.
3. **Build a fourth course around route choice.** A descending parking structure could offer an open ramp for a long flight, a pillar-lined shortcut for Arcade, and a low-speed side lane for Safety. Give each branch a clear visual target and test the safest course line with a starter kit.
4. **Playtest scoring and Safety balance with real inputs.** Measure hit-to-hit comprehension after a camera cut, how players discover braking and the separate brace/air reserves, and whether Agile saves enough damage through better routing to justify its vulnerability.
