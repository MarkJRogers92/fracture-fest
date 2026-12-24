# Fracture Fest 2.21.1 · Flight instructions

[Play](https://markjrogers92.github.io/fracture-fest/) · [Crashdown notes](HANDOFF-2.21.0.md) · [Player guide](README.md) · [Project guide](HANDOFF.md)

During Aftershock practice on a 390 × 844 screen, the launch badge covered the second line of the instruction. Perfect Bail and Side Huck now follow the score and lesson text in the document layout. The badge fades in place. The next impact message returns to its usual position relative to the camera. Gameplay and saves are unchanged.

On screens up to 480 pixels wide, the course name takes the top left corner above Settings. The title still shows the full game logo. The score scales with the screen width to fit the impact animation.

Run the [standard build and manifest checks](HANDOFF.md). The regression in `node tools/tests/hud-lanes.js` starts Aftershock practice, bails on orange and measures the actual badge and lesson bounds on desktop, portrait and landscape screens. It also checks a six-digit score on a small phone. For the touch sequence, run `SCHOOL_TOUCH=1 node tools/tests/stunt-school.js`.
