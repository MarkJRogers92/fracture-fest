# Fracture Fest 1.41.1 | Flicker fixes

This patch starts from 1.41 at `4a6df57`. Play the root `index.html` offline or deploy the files in `dist/`.

## Rendering

- **Sun shadows.** Directional shadow samples stay fixed as the screen moves. The shadow camera follows the action on the shadow map's pixel grid, with the same placement used for replays. The controlled pan changed 5,263 pixels in 1.41 and zero in 1.41.1.
- **Course surfaces.** The Car Wash entrance columns end below the blue fascia so two materials no longer compete at the same depth. The concrete below the Civic Center paving and Parkade roof finish sits farther below the surface. The last Civic Center step uses one flat visible face. The Mercy ramp uses a depth bias at the platform join. The course colliders stay as authored.
- **Depth and effects.** The main camera's near plane is 0.12 m to improve depth precision. The X-ray scanlines are subtler and stationary.

## Verify

`tools/tests/shadow-stability.js` checks that the light target aligns to the shadow map and that a shadow stays visually stable through six aligned camera positions. Run it with `npm ci --prefix tools/tests` and a Playwright Chromium installation or `FF_CHROMIUM_PATH`. Run `npm run build` before testing.

Claude has the publication decision. Review the laterally moving camera at the Car Wash and the start decks at Civic Center Steps, Skyline Parkade, and Mercy General. Use the existing workflow if the build is ready and verify the public version starts a run.
