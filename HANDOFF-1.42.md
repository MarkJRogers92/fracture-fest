# Fracture Fest 1.42 | Merge and final pass

1.42 merges two lines of work and then polishes the result.

- **Claude's 1.39 visual pass.** Crash camera vs. scenery, phone HUD fit, X-ray banner placement. See `HANDOFF-1.39.md`.
- **The outside review branch, 1.40 → 1.41.1.** It started from 1.39 commit `e0c2f1f` and arrived as a git bundle (`review/1.41.1`, head `b06fe83`). It adds:
  - Iron Patient report actions
  - the replay dock rework, bail-timing marks and portrait 9:16 clips
  - a cached 15 Hz security feed
  - GPU-waved flags
  - stable sun shadows
  - fixes for flickering course surfaces

  See `HANDOFF-1.40.md`, `HANDOFF-1.41.md` and `HANDOFF-1.41.1.md`.

## Merge decisions

- **Car Wash gantry beams.** Both lines fixed the same Car Wash failure in `tumble-view.js` in different ways:
  - **1.39:** the beams fade while they block the rider.
  - **Review branch:** the beams stay solid and the chase camera lines up past them.

  I built both and ran the same seeded Car Wash crash through the probe. The camera paths matched to within 0.1 m except in the last frame, and the impact and settle frames looked the same. 1.42 keeps the review branch's solid beams. The 1.39 beam fade (`fadePassMats`) and its test hook (`FF.surfOf`) are removed, so there is less code and no material swapping at run time. The brushes still fade out of the way as in 1.39.
- **`tumble-view.js`.** Uses the review branch's version. It counts only geometry that draws, because an invisible physics collider does not hide the rider.
- `HANDOFF-1.39.md` is the same in both lines.

## Final pass

- **Security feed vs. the X-ray hit.** In the desktop tour, the security-cam inset stayed up over the X-ray hit on the Steps, the Freight Yard and the Parkade. It covered part of the skeleton, and on the Freight Yard it showed an empty dark box. The feed now steps aside, instantly, while the X-ray is on (`G.xray > 0.05`), on every screen size. It comes back if the chase is still running when the X-ray ends. `security-guard.js` asserts it.
- **Replay dock on desktop.** The review branch's dock was 640 px wide. That left **Postcard** alone on a second row of actions. The dock and its header are now 700 px wide. All actions fit on one row, and the dock is one row shorter over the scene. Phones are unchanged (full width less 24 px).
- Version 1.42.0.

## Checks

- **Tours.** Desktop (74 screens) and phone (34 screens) on the merged build. No console errors (only driver performance notices). I compared the impact and settle frames with the 1.39 tour.
- **Replay dock.** Checked on an iPhone 13 and at 1280 × 720, on the full run and on Bail timing with the Press and Release marks.
- **Suite.** On the merged build: 38 tests, 1 failed. The failure was `security-guard.js`, edited mid-run: its new X-ray check caught the feed over the X-ray, the behaviour 1.42 fixes. On the final build: 38 tests, 0 failed.

## Open

- **Parkade shuttle bus.** In the tour's Parkade run, the crash camera sits beside the shuttle bus, which fills the left 40% of the frame. The rider stays clear and in view, and 1.39 shows the same frame. A seeded probe run did not reproduce it, so it is left for a camera pass with a reproducible case.
- The review branch's open items: save portability, recalibrating the Called Shot odds, and the longer roadmap in its handoff.
