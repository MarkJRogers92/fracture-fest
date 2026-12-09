# Fracture Fest 1.19 — handoff

This builds on 1.18 (see `HANDOFF-1.18.md`). Build with `npm ci` and `npm run build` as before.

1.19 reworks Safety Trials. Before it, steering in the air hardly changed the outcome, and bracing was close to "press Space at some point". Now a Safety run has a target you can see, a brace you can time and a report that says how you did. It has four parts:

- **the crash mat**, a landing target in a new lane every attempt;
- **the brace ring**, which grades your timing;
- **the landing card** on the report, with less text on the HUD;
- **the paramedic**, a Meshy character who reacts to your landing.

## 1. The crash mat (`src/56d-safety-mat.js`, new)

- **Where:** Civic Center Steps, Freight Yard and Suds City Car Wash. The skatepark's runoff, the Parkade's EXIT lane and the Mercy Ramp drop-off box already were targets, so those stages have no mat.
- **Lanes:** three per stage, never the same lane twice in a row. The lane comes from `balanceSeed` when it is set. On the steps the half you ride is too narrow for side lanes (centre rail on one side, cheek wall on the other), so the lanes run down the stairs instead: close in, mid-way, further down.
- **Preview and commit:** the title screen shows the mat (`SafetyMat.preview()`). Starting a run commits to it (`next()`), and the following run gets a new lane.
- **Finding it:** a beacon (a beam with a red-cross sprite) stands over the mat while you aim and roll, then fades in flight. The aim hint names the lane (*Crash mat on the left*, *Crash mat close in*).
- **Physics:** the mat has no collider. It drapes over the ground, stair noses included, and `surface()` swaps any ground hit inside its footprint for foam:
  - mat: hardness 0.55;
  - bullseye (0.62 m radius): hardness 0.42.

  While a body part lies on the foam, `step()` bleeds off its sideways and angular speed, so a mat landing stays on the mat instead of tumbling down the stairs.
- **Scoring:**
  - a mat landing counts as reaching the checkpoint (`Safety.assess`);
  - the first touchdown is graded Bullseye, On the mat or Missed the mat (with the distance);
  - skills on the report: Bullseye pays 6 credits, On the mat pays 3.

## 2. Steering and the brace ring (`src/56b-safety-air.js`, `src/59-aerial.js`)

- **Steering:** in Safety, arrows now only slide you, without rotating the body. In playtests, the old turn tipped riders onto their heads when they steered toward the mat. Tuck-and-turn still needs Space plus an arrow, and only while you are higher than 0.5 s from the ground.
- **Landing guide colours:**
  - gold over the bullseye;
  - mint over the mat;
  - pale off the mat;
  - red when you will land head first.
- **Brace grading,** by how long Space has been held at the first big hit:

  | Grade | Hold before impact | Hit factor |
  |---|---|---|
  | Perfect | ≤ 0.3 s | 0.4 |
  | Good | ≤ 0.7 s | 0.5 |
  | Too early | longer (arms tire) | 0.5 rising to 0.74 |
  | None | not held | 0.9 |

- **The brace ring:** a DOM ring closes on the projected landing spot during the last 1.15 s of flight. It reads BRACE, then **NOW!** (green) inside the perfect window. Once you hold Space it shows the grade you will get.
- **Calls:** each landing gets one HUD pop, with the mat grade as the big text and *brace · body part · distance* underneath. A bullseye adds 3D text, a gold ring and a cheer. The standalone brace pop no longer appears after a later bounce, which used to contradict the report.

## 3. Report and HUD text (`src/60-game.js`, `src/56-safety.js`, `src/56c-iron.js`, `src/59e-tutorial.js`)

- **Your landing card:** three grades (Mat, Brace, Landed), the skills with their credits, and one tip. The tip is picked by what went wrong: an early brace, no brace, a missed mat, and so on.
- **Shorter text:**
  - The hints are cut to one line each: *Crash mat on the left · Release in the green*, *Steer for the mat*, *Steer onto the mat · Brace as the ring closes*.
  - The stage preview uses three chips (*Reach the mat or the line*, *N damage max*, *No bad breaks*).
  - Stage tips are shorter.
  - The Safety bail cue is gone.
  - The Iron Patient card is one compact row under the stage card, and its button keeps `id="ironbtn"`.
- **Tutorial:** the cards mention the blue mat and the closing ring.

## 4. The paramedic (`src/56e-medic.js`, new; `assets/medic.glb`, new)

- **Placement:** she stands at the far corner of the mat, on the side nearer the middle of the stage. On the steps she stands across the centre rail, level with the mat.
- **Behaviour:** she idles while you line up, turns to watch the rider in flight, then reacts to the mat grade:

  | Grade | Reaction |
  |---|---|
  | Bullseye | two-handed cheer |
  | On the mat | thumbs up |
  | Missed | shrug |

  After the reaction she returns to idle. She has no collider and does not affect scoring.
- **Asset:** generated with Meshy (text to 3D, then rigging, then four animations from its library: Idle, Cheer with Both Hands, Half Squat with Thumb Up, Shrug). Meshy exports each animation as a full 3 MB GLB, so they were packed into one 0.54 MB file:
  - the mesh and skin from the Idle export;
  - the 2048 px texture re-encoded to a 512 px JPEG;
  - tangents dropped (the material has no normal map);
  - clips resampled to 15 fps;
  - constant tracks reduced to one key, and identity scale tracks removed.
- **Build:** `tools/build.mjs` embeds the file as `<script id="meshy-medic-glb">` next to the rider. The model is unpacked when the page is idle after boot (`requestIdleCallback`). If it fails to load, the game runs without her.

## Tests

`tools/tests/safety-landing.js` (new) covers:
- the plaza mat preview and card text, and that a new run changes the lane;
- the skatepark having no mat;
- three Freight Yard runs with a perfect brace, an early brace and none. Each checks the grade, that the ring showed and read NOW!, the three-grade landing card, that a perfect brace takes no more damage than none, foam hits, that a mat landing counts as reaching the landing, the skills text, and the medic's reaction to each landing.

Last result: perfect brace landed a bullseye with damage 0; early brace landed on the mat with damage 0; no brace landed a bullseye with damage 13.

## Balance notes

Probe runs on the Freight Yard:
- no input: mostly fails;
- a late brace: Bronze or Silver, sometimes Gold;
- aiming, steering and bracing: mostly Gold.

The steps follow the same pattern with more noise: the far lane needs more charge. The Car Wash is still forgiving.
