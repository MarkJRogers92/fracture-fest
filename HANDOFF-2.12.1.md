# Fracture Fest 2.12.1 · Shaggy

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.12.0.md)

Shaggy has a new Tripo model and portrait. He keeps the original `meshy` save key, rider goals and place in the lineup. The model uses the existing 15-joint game rig, with 15,988 triangles and one 1,024-pixel texture. The texture was resized from the 4K source and checked in the rider studio against the 2K preview.

The portrait framing and wardrobe fit follow the new head shape. Shaggy now uses the sculpted face controls and the same seated leg adjustment as the other Tripo riders in the kids’ wagon. The crash physics and scoring are unchanged.

After the checks in AGENTS.md, run `node tools/tests/web-build.js`, `node tools/tests/rider-picker.js`, `node tools/tests/acting.js` and `node tools/tests/tripo-riders.js`. The ride test covers Shaggy and the six other Tripo riders on all six rides, including foot clearance in the wagon, X-ray and replay.
