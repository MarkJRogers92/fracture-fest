# Fracture Fest 2.13.0 · The Big Break

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.12.3.md)

In Settings, **In-run X-rays** stores `fractureView` in the existing settings record. Missing choices start on Cinematic. Advanced Arcade controls and saved control preferences are unchanged. Standard retains the 0.75 second scan. Reduced motion skips the side cut and uses Standard timing when Cinematic is selected. Off still records diagnoses for the chart and replay.

The shot decision in `src/modules/fracture.mjs` uses real playback seconds. Displaced fractures get 0.8 seconds. The first compound can override cooldown, extending an active shot to 1.25 seconds. Impact speed of at least 18 on a compound or a second compound in that shot raises the cap to 1.5 seconds. The camera widens on grouped contacts, checks for obstacles and blends back to the chase. Only X-ray bone meshes draw through scenery.

**Replay worst fracture** uses the first recorded frame with the highest fracture tier, breaking ties by points. The strongest impact and best trick remain separate replay choices. The new clip uses the original recorded timing and leaves results alone.

Hard, fixed surfaces can give a small secondary bounce along the contact normal. Safety, moving props and the Bouncy Castle override retain their existing response. A rider protects a hurt leg and avoids pulling with injured arms during the post-run reaction.

Use the [project checks](HANDOFF.md). The controls regression test now uses the same loopback origin as other persistence checks and asserts the saved mode both before and after reload. Run `node tools/tests/fracture-cinema.js` for all three X-ray modes, reduced motion and the report replay. `node tools/tests/xray-readable.js` samples pixels on three courses. GitHub Actions runs the entire browser matrix on push.
