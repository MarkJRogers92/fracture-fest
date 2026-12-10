# Fracture Fest 1.39 — Visual pass: crash camera and phone HUD

1.39 fixes what the 1.38 screenshot tour showed looking broken or cluttered. Gameplay, balance and save keys are unchanged, and nothing adds rendering cost. Design: `docs/superpowers/specs/2026-12-10-visual-pass-139-design.md`.

## Crash camera vs. scenery

- **Car wash brushes.** Each brush prop carries `seeThrough` (its reach in metres). `updateSeeThrough()` in `src/59h-camera.js` runs at the end of `updateCamera`. During ragdoll, settle and report, a brush fades out (then hides) in two cases: the camera is within reach + 1.1 m of its centre, or the line from the camera to the rider's chest passes through it. Each brush gets its own copy of its materials, so the brushes the camera is not near stay solid. A ghost of a brush stacks its 18 strips into a wall, so brushes fade fully rather than to a ghost like the characters.
- **Camera sight checks.** Surfaces can carry `cameraPass`. The brushes and the gantry beams over the open top of the tunnel have it. `chaseReach` and `sightClear` ignore colliders with that flag, and `solidHit` ignores meshes whose material has `userData.cameraPass` (the beams use their own `beamSteel` copy). The crash camera therefore keeps the car wash's overhead view instead of pulling in among the brushes.
- **Grounded chase.** In `chooseChaseView`, a rider tumbling on the ground switches to a clear shoulder once the straight view is pulled in to less than 55% of its length (65% to stay on that shoulder). The air keeps the old 2 m rule. At the Parkade this stops the camera hugging the side of the shuttle bus.
- **Near the lens.** Dust puffs fade out within about 1.4 m of the camera, beyond their own size. Car wash soap bubbles shrink away within 3 m. Neither can fill the screen with a pale blur any more.

## Phone HUD

- **Banner fits.** `#pop` slams in from `--pop-in` (2.2 on desktop). At 620 px wide or less it starts at 1.15, so "COMPOUND FRACTURE" no longer runs off both edges during the entrance.
- **Slim air card.** On a phone the air card hugs its contents, and its keys fit in one smaller row. The portrait in-flight camera's keep-in-frame floor is now NDC −0.22 instead of −0.4, so the rider stays above the card.
- **Security feed.** On a phone the feed already steps aside while the air card is up. It now does so instantly (`#cctv.aside` removes its fade), so its REC and CAM 2 labels no longer show through the card.

## X-ray banner

- On desktop the banner sits at 26% instead of 30%.
- On the banner's second frame, after the impact camera has cut in and while the banner is still fading in, `updateFX` scores two bands: the default high band and a low one (68% on desktop, 63% on a phone). Each band counts the rider's projected body parts and any bone-riding x-ray label, with a label worth four parts. The banner drops low only when the low band covers strictly less. In the tour, most impacts keep the high band, and the low band is used where it clears the rider.
- A heavier label weight (6) was tried and dropped. At the Mercy Ramp it put the banner over the impact glow.

## Checks

- **Before/after tours.** Desktop (74 screens) and phone (34 screens), no console errors. Every impact and settle frame looks the same or better.
- **Probes.** At the Car Wash, the camera no longer sits inside the brushes and the giant bubbles are gone. At the Parkade, the camera holds a clear side view with the bus behind the rider.
- **Suite.** See the commit for the result.
