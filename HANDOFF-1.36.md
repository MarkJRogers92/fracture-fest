# Fracture Fest 1.36 — Faster first load, steadier framing

1.36 makes the web build load faster with no visual change, keeps the rider on screen through the air, and stops the report stamp from covering rows. Gameplay, balance and save keys are unchanged.

## Faster first load (web build)

These changes are in `tools/build.mjs`. The offline `index.html` is unchanged apart from the code fixes below.

- **Physics as its own file.** Rapier's compat build embeds its wasm as base64 inside the game code. The build now strips it out and writes `dist/rapier.wasm` (2.9 MB, served as `application/wasm`). The init call becomes `module_or_path: globalThis.__ffFiles.rapier`. `game.js` shrinks from about 5.4 MB to 1.5 MB. The build throws if the Rapier call is not found, so a dependency update cannot silently ship the old embed.
- **Parallel downloads.** The page's `<head>` preloads `game.js` (`modulepreload`), `rapier.wasm` and `models/rider.json` (`preload as=fetch crossorigin`). The browser starts all three at once instead of finding them one after another. The links go right after `<meta charset="utf-8">`; the build throws if that tag is missing.
- **Smaller characters.** Model buffers use `KHR_mesh_quantization`, which three.js reads natively:
  - normals and tangents become normalized 16-bit (8 bytes per vertex)
  - texture coordinates in [0, 1] become normalized unsigned 16-bit
  - 32-bit indices whose maximum is at most 65535 become 16-bit
  - positions and skin weights stay float. Packing the weights opened hairline seam cracks on animated characters (a fan's sleeve, the attendant's neck), so it was dropped.
  - meshes with morph targets are skipped.

  Models went from 5.8 MB to 5.07 MB. Renders of every model match the unpacked originals within 1/255 per channel, except one pixel on one fan at 9/255.
- **Result.** The web build totals 11.46 MB, down from 13.19 MB. On a throttled 25 Mbps / 40 ms link under the artifact's content rules, the rider first appears at about 15.0 s instead of 17.1–18.4 s. The game is ready about 0.5 s sooner.
- **Tried and dropped.** Warming shaders with `compileAsync` made boot slower in the test browser (5.7 s against 4.0 s), so `renderer.compile` stays.

## Keep the rider in frame

- With camera motion on, the in-flight camera aims between the rider and the landing spot. Its damping let the rider drift to the screen edge (NDC x up to 0.96, often off screen in the tour's air shots).
- `src/59h-camera.js` now projects the rider each airborne frame. Past a 0.62 margin (or near the top or bottom), it pulls the aim toward the rider and backs off slightly. The correction (`G.frameFix`) builds up quickly and fades out after the rider lands.
- Peak drift is now about 0.70 on the Steps, 0.71 in the Parkade and 0.65 at the Car Wash. `landing-guide.js` still sees the landing marker on 96.5% of airborne frames.

## Report stamp

- On desktop, the condition or medal stamp was attached to the clipboard, so it stayed put while the report scrolled and covered the injury points and the XP line. It now sits on the paper (`.paper > .rstamp`) and scrolls away with the header. It also sits 5px higher, so it no longer touches the course name.
- The phone layout, with the stamp in the totals block, is unchanged.

## Tests

- `careertest.js` rebuilt its Chapter 1 fixture from `localStorage` straight after a reload. That could run before the old page's write landed, and the run then started with 0 stars. This was the intermittent failure noted in 1.35. It now builds the fixture from the save it read before the reload.
- `web-build.js` serves `.wasm`, sends the artifact's full content rules, and checks that `rapier.wasm` is requested.
- Full suite: 33 tests. All pass, including `careertest.js` on repeated runs after the fix.
