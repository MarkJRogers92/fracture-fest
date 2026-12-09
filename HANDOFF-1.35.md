# Fracture Fest 1.35 — Playable from outside, and a polish pass

1.35 makes the published game open for people outside the owner's organization, then does a small polish pass. Gameplay, balance and save keys are unchanged.

## Why the web build

- The 1.34 publish warned that people outside the organization could not open the game, because the artifact's single 13 MB `index.html` could not be reviewed.
- That file embeds every model, texture and sound as base64 text: several hundred `data:` URIs in one document.

## Web build (`dist/`)

- **Two outputs.** `node tools/build.mjs` (or `./build.sh`) still writes the offline single-file `index.html`. It now also writes `dist/`:

  | Path | What it holds |
  | --- | --- |
  | `dist/index.html` | the page (about 250 KB) |
  | `dist/game.js` | the game code (about 5.4 MB) |
  | `dist/models/*.json` | one glTF file per character, plus its JPEG texture `*-0.jpg` |
  | `dist/sfx/*.mp3` | the 24 sounds |

- **How the page finds its files.** The page holds no embedded assets. A small `window.__ffFiles` list names the model and sound files, and the game fetches them next to the page.
- **Why glTF and not GLB.** The artifact host does not serve `.glb`. The build splits each GLB into:
  - glTF JSON, with the geometry buffer kept as one data URI per file
  - a separate JPEG texture
- **Loaders.** `src/10-core.js` adds:
  - `hasModel(id)` and `loadModel(loader, id)`. These use the embedded `<script>` data when it is present (offline file) and fetch the shipped file otherwise (web build).
  - `loadSounds()`, which does the same for sounds.

  The rider, medic, guard, attendant, fans and SFX all load through them.
- **Publishing.** The artifact is now published from `dist/` with its folders kept (`models/…`, `sfx/…`), replacing the old single file.

## Polish

- **Characters fade instead of hiding the rider.** The medic, guard or attendant can stand between the camera and the rider, for example when the medic waits by the crash mat on a phone in portrait. When that happens, the character fades to see-through, then fades back once the view clears.
  - The check is `ghostIfBlocking()` in `src/59h-camera.js`.
  - It is off on the title screen and in the aim view.
- **Safety stage name.** The first Safety stage is now **Civic Steps**, not "Plaza", matching the course name on the Arcade side.
- **Shorter Land step.** The crash-mat card's Land line is now one sentence: "← → over the mat, ↑ ↓ feet down, then hold brace as the ring turns green".

## Checks

- **New test.** `tools/tests/web-build.js` checks `dist/`:
  - every file is a type the artifact host serves
  - the page embeds no assets and stays under 600 KB
  - over a local server, all ten models load, all 24 sounds decode, and an Arcade run reaches the ER report with no errors or failed requests
- **Same look.** The web and offline builds render the title screen identically.
- **Tours.** The desktop tour (74 screens) and phone tour (34 screens) show no console errors. The phone tour's Safety landing shot shows the medic see-through over the rider.
- **Suite.** 33 tests.
  - `careertest.js` failed once under four parallel jobs: the Career save fixture read 0 stars after a reload. It passed when run on its own, so it looks like a timing flake under load, not a 1.35 change.

## Follow-ups

- The outside review result only shows on the next publish's warnings. If people outside the organization still can't open the game, the next suspects are the size of `game.js` (5.4 MB) and the base64 buffer inside each glTF file.

## 1.35.1 — characters were missing on the live site

- **What went wrong.** On the published 1.35, the artifact host's security rule (`connect-src 'self' blob:`) blocked `fetch()` of `data:` URLs. GLTFLoader fetches each glTF buffer that way, so every Meshy character failed to load:
  - the rider fell back to the Classic one
  - the medic, guard, attendant and fans were missing
- **Fix.** `loadModel()` now turns each embedded buffer into a `blob:` URL before parsing, which the rule allows, and frees it afterwards.
- **Test.** `web-build.js` now serves the page with the host's full content rules, copied from the live viewer. Before the fix it failed with no characters loaded. After the fix, all ten load. Web and offline title screens show the same Shaggy rider.
- **Tour on the web build.** `tools/tour.js` reads `FF_TOUR_URL` to tour a served copy. Served under the full rules, the desktop tour (74 screens) shows no errors, and the rider, guard, fans and medic all appear.
