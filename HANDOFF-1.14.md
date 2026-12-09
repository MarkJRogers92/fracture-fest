# Fracture Fest 1.14 — handoff

This builds on 1.13 (see `HANDOFF-1.13.md`). Build with `npm ci` and `npm run build` as before. This release fixes the remaining findings from the 1.12.1 review: the flight hint that stays up after the crash, the hidden settle reaction, the phone impact camera, the Career report's default button, the cut-off Daily card, the charge prompt, and the near-black trees.

## 1. Flight hint fades after landing (`src/60-game.js`, `src/00-head.html`)

- `releaseRider` sets `G.flightHint`. In the ragdoll update, `G.groundT` counts time on the ground (it resets while airborne, and for the first 0.3 s after release).
- After 0.4 s on the ground, or when the settle starts, `#hint` gets `fade-out` (opacity 0 over 0.35 s).
- A bounce back into the air does not bring the hint back. `HUD.hint()` clears `fade-out` whenever it sets new text.

## 2. Settle camera keeps the rider in view (`src/60-game.js`)

- **`sightClear(p, direction, reach)`.** Checks a sight line two ways:
  - a Rapier ray that ignores the rider's colliders;
  - a three.js ray against `courseGroup` and `cartGroup`, ignoring hidden and see-through meshes (`solidHit`). This catches buildings, walls and trim that have no colliders. The ray runs from the far end back to `p`, because walls are single-sided.
- **`settleView()`.** Runs once when the settle starts.
  - It tries 16 yaws, starting from the current camera side and alternating outwards. It keeps the first one from which head, chest and pelvis are all clear, and the camera spot is above the ground.
  - It uses pitch 0.42 and distance 5.4, or 0.72 and 6.4 in portrait, so the camera looks down past the cart.
  - The slow sway (±0.22 rad) runs only if both ends of the sway are clear too.
  - If the chosen side differs from the current one, the camera cuts there (`snap`) instead of swinging through whatever was in the way.
  - This replaces the old constant orbit, which turned behind props.
  - It takes about 6–45 ms once, in SwiftShader.
- **Crash cut and punch-in.**
  - `crashCut` uses `sightClear`, so it also avoids the cart and drawn walls.
  - In portrait it stands back (4.2 m instead of 2.6 m) and higher, with a 44° FOV, so the whole body fits the narrow screen.
  - The focus punch-in (`G.focusT`) checks its line once (`G.focusClear`) and skips the zoom if it is blocked. In portrait it zooms less.

## 3. Phone HUD during impacts (`src/00-head.html`, `src/60-game.js`)

- **Comic words** (CRACK!, SNAP!) scale down on tall screens by `clamp(aspect × 1.15, 0.55, 1)`. They are nudged sideways each frame so the whole starburst stays on screen.
- **Injury cards** (max-width 620 px):
  - 148 px wide instead of 178 px;
  - single-line name and type, with an ellipsis;
  - no multiplier;
  - at most 3 cards instead of 4.
- **The big pop banner** sits at 37% from the top on phones, below the cards.

## 4. Menus and prompts

- **Career report** (`bindCareerReport`): `Career.finish` returns `best`. Below three stars:
  - **Retry** is first in the row, styled as primary, focused, and the controller default;
  - **Next** is a quiet button.
  - At three stars, **Next** is the default as before.
- **Charge prompt:**
  - Arcade: "Hold to charge, release when the meter is full". Safety: "…release at the green mark".
  - The key hint adds "The meter swings up and down while you hold".
  - The old Safety-only power line is removed.
- **Title at laptop heights** (max-height 780 px): a smaller logo, tighter course cards and tagline. The Daily Shift card now clears the pinned **Crash now** row at 1280×720 and 1366×768.

## 5. Near-black trees (`src/19-backdrop.js`, `src/20-level.js`)

- Each backdrop tree's colour used `offsetHSL(…, lightness ± 0.05)`. three.js applies that in linear colour, where the forest green's lightness is about 0.03, so a negative offset clamped some trees to pure black.
- Brightness now varies by a factor (0.8–1.2). Leaf blobs on course trees get the same change (0.85–1.15).

## 6. Tests

| Test | What it checks | Result on this build |
|---|---|---|
| `settle-view.js` (new) | Three courses × four inputs × desktop and phone. During the settle, head, chest and pelvis must all be on screen, clear of the HUD, and not blocked by a collider or a drawn solid mesh, on ≥ 80% of samples. The flight hint must be gone. | 97.4% (the 1.13 camera scored 71.1% on the same check) |
| `input-transitions.js` | New assertion: a Career report below three stars focuses Retry, and Retry is the controller default | pass |
| `career-progress.test.mjs` | `finish()` reports `best` | 8 of 8 pass |

`regress.js`, `seedtest.js`, `settle-report.js`, `cliptest.js`, `careertest.js`, `bail-window.js`, `trick-finish.js` and `landing-guide.js` all pass.

## 7. Not done

- The one remaining blocked settle case in `settle-view.js` is a small prop that is not in `courseGroup` (Freight Yard, steering up), and the rider is still mostly visible.
- Still open from the review:
  - Bullet Time for doubles;
  - the Called Shot and Set Dressing feature ideas;
  - checking whether steering into the crowd dominates scoring, which needs real play.
