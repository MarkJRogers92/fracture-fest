# Fracture Fest 2.9.2 · Faster frame rates

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site)

## For players

- Balanced and High graphics now run over twice as fast, locking to 60 FPS with fewer dropped frames during crashes and camera transitions.
- Camera occlusion checks and settle framing no longer hitch on dense courses or near front-row fans.
- Shadows, bloom, ambient occlusion, cloud shading, and distant scenery are lighter while keeping the same look and full-resolution depth shading.

## Implementation

- Added a binary AABB BVH (`buildStaticBVH` / `staticBVHRaycast`) on merged static level geometry in `src/20-level.js` and padded local AABB raycasting + frustum culling for skinned fans in `src/59d2-fans.js`.
- Folded ACES Filmic tone mapping and sRGB output into `GradeShader` in `src/10-core.js`, removed the redundant `OutputPass` and `overlayPass` copy, halved `UnrealBloomPass` input resolution (`SoftBloom`), tuned `GTAOPass` (`0.4×` scale, 8 samples, lighter denoise while keeping full-res `depthTexture`), set `balanced`/`adaptive` shadow maps to `1024×1024` (`high` at `2048×2048`), and added Retina pixel-area caps in `targetPixelRatio()`.
- Pre-compiled the direct-to-screen `overlayScene` comic-text shader during warm-up in `src/14-warm.js`.
- Replaced 4-octave per-fragment procedural noise in `ffCloudShade()` (`src/11-lighting.js`) with a pre-baked seamless `128×128` tileable `DataTexture` lookup (`ffCloudMap`) and throttled tiny continuous `Lighting.tick` rebuilds.
- Disabled shadow casting on tiny 5 cm flowers, distant block crowds, and skinned fans (which already have ground contact shadows), and trimmed triangle detail on distant crowd primitives, leaf puffs, and horizon terrain (`src/19-backdrop.js`, `src/20-level.js`, `src/59d-crowd.js`, `src/59d2-fans.js`).
- Removed live-gameplay CSS `backdrop-filter: blur(...)` over the WebGL canvas (`src/00-head.html`), cached `getBoundingClientRect()` in `Guard.drawFeed()` (`src/56h-guard.js`), and skipped redundant interpolation/skin sync/look updates at exact step boundaries in `renderRun()` (`src/60-game.js`).

## Verification

- **Apple Metal GPU (`1280×720` @ DPR 2, Plaza):**
  - High GPU render: `37.89 ms` → `16.95 ms` (live RAF median/p95 `50.0 / 83.4 ms` → `16.7 / 16.8 ms`).
  - Balanced GPU render: `25.69 ms` → `10.25 ms` (max RAF `450 ms` → `16.8 ms`).
  - Performance GPU render: `7.30 ms` → `5.19 ms`.
  - Civic Center Steps shadow triangles: `290,420` → `117,224` (−60%); drawn triangles: `572,016` → `324,461` (−43%).
  - Final Sale Mall rendered triangles: `410,926` → `187,009` (−54%).
  - Civic Center Steps `settleView` spike: `51.3 ms` → `1.4 ms`; max single raycast: `12.9 ms` → `0.5 ms`; total raycast CPU time: `565.3 ms` → `17.4 ms`.
- **Build & suite:** Verified with `npm run build`, `shasum -a 256 -c WEB-SHA256.txt`, 222/222 unit tests (`tools/tests/*.test.mjs`), and 8 browser acceptance tests (`surface-stability`, `shadow-stability`, `mall-frame`, `look`, `first-crash-warm` with 0 runtime shaders compiled on plaza, mall, and garage, `settle-view`, `tumble-view`, `xray-readable`).
