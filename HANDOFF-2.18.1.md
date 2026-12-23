# Fracture Fest 2.18.1 · Solid hills

[Play](https://markjrogers92.github.io/fracture-fest/) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.18.0.md)

This release keeps the existing modes, graphics settings, courses and saves.

- **Hills over the course floor are solid.** The floors of Loading Dock, Plaza and Garage run on underneath the drawn hills. A rider thrown that far came to rest on the floor, out of sight under the grass. `enterOutfield` in `40-physics.js` now treats the foot of a hill as the edge of the course, so the hills join the physics world there too. Landing on one pays Out of the Park. The other courses have no such overlap.
- **Correction to 2.18.0.** Its notes said that runs staying on the course played out exactly as in 2.17.0. The landing guide reads the hills and times the rider's brace, so a flight towards them can tumble and score differently.

## Regression checks

Follow the [standard checks](HANDOFF.md). `node tools/tests/out-of-bounds.js` also drops a rider on the hills over those three floors.
