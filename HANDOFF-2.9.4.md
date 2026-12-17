# Fracture Fest 2.9.4 · Flail or pose?

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site) · [Previous release](HANDOFF-2.9.3.md)

## After the bail

| Move | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Flail | Keep holding Space | Keep holding A | Hold Flail |
| Pose | Release Space, hold Shift | Release A, hold LT | Release Flail, hold Pose |

Gold shows flailing. Press up or down to flip, or sideways to roll. Blue shows posing. Leave the direction neutral for Starfish, press up for High Dive, down for Tuck or sideways for Flying Kick. Release the pose before impact and tap again on the rebound cue.

If you hold both buttons, flailing wins. The prompt tells you which button to release.

## What changed

The existing air card switches its key labels and highlights as you play. It shows the active move, keeps the landing forecast, and still fades when it crosses the rider or landing marker. Touch buttons match the card colors. The controls table now puts bail, flail and pose together.

The card follows the simulation. Modes without poses keep their own controls. The upgraded Runway Model perk can still offer a pose with no air control left. Controls, scoring, physics and saved data are unchanged.

## Verification

- Rebuild with `npm run build` and verify the 493 web files with `sha256sum -c WEB-SHA256.txt`.
- Run `node --test tools/tests/*.test.mjs` for the unit suite.
- Run `node tools/tests/flight-controls.js` for a held bail, a flip, conflicting buttons, a switch into High Dive and Starfish, controller labels, and the empty meter with and without free poses. The test checks desktop and both phone orientations.
- The web test now serves WebP with the same content type as the live site, compares the nine lineup cards with the shipped portraits and checks that the selected portrait decodes on the title screen.
