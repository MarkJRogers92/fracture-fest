# Fracture Fest 2.18.0 · Out of the Park

[Play](https://markjrogers92.github.io/fracture-fest/) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.17.0.md)

This release keeps the existing modes, graphics settings, courses and saves.

- **Solid ground outside every course.** Riders who cleared the edge used to sink through the scenery and finish the run in the void. `Backdrop.build` now prepares flat slabs, with the course's own floors cut out, and a mesh of the drawn hills out to about 180 m. `enterOutfield` in `40-physics.js` adds them when a rider or cart comes within a metre of the edge. Until then the physics world is the same as in 2.17.0. Do not add this ground up front: even distant colliders change how a seeded tumble resolves. Rescue rider uses the same function for its own copy of the world.
- **`groundAt`** includes the hills, so the camera, landing guide and paramedic follow the slope. The landing guide also times the rider's brace, so a flight towards the hills can tumble differently from 2.17.0 and score differently, even when it lands on the course.
- **Out of the Park** and **Man Overboard** are one style bonus of 1,500, paid once per run. Safety Trials do not pay it. The paramedic stays ashore on the Cruise Ship.
- **Backdrop.** A flat apron joins the terrain to small venues, which used to show a bare ring. Trees take their height from the drawn mesh.
- **Comic words** left far outside the view by a camera cut fade out. Words near the edge still move back into view, and X-ray labels still follow their bone.

## Regression checks

Follow the [standard checks](HANDOFF.md). `node tools/tests/out-of-bounds.js` drops a rider outside all 29 courses and checks the landing, the resting height and the bonus. `node tools/tests/popup-onscreen.js` covers the comic words. `report-bonuses.test.mjs` covers the bonus.
