# Fracture Fest 1.25 — changelog

1.25 adds a character: a security guard who doesn't want shopping carts on his steps.

## Security guard — `src/56h-guard.js`, `assets/guard.glb`

The guard is a chubby man with a moustache, in a navy uniform and a peaked cap, with a whistle on a cord. He was made with Meshy: text to 3D, refined with a texture prompt, rigged at 1.75 m, with four animations:
- idle;
- run;
- shout;
- stomp.

He was packed like the medic: one skinned mesh, a 512 px texture and four clips at 15 fps, in 0.47 MB.

**Where.** He stands beside the start deck in Arcade, Career and the Daily Shift on three courses. His spot is set per course, relative to the course start (`SPOTS`), clear of the cart's line:
- Civic Center Steps;
- Freight Yard;
- Skyline Parkade.

He is not on the Drainpipe Skatepark or the Car Wash, and never in Safety Trials, where the stunt is sanctioned.

**What he does.**
1. While you aim, he turns to glare at the cart.
2. On launch, he blows two blasts on a pea whistle (synthesised with `AU.tone`, about 3 kHz with a fast warble). He plays his shout clip, and a **HEY!** *no carts!* comic word pops over his head.
3. About a second later, he runs after the cart at 4.6 m/s.
4. He pulls up at the first drop below the deck: the top stair, the dock edge or the end of the ramp. He also stops after 2.6 s, or once the cart is 16 m away.
5. He stamps his feet, then turns to watch the rider for the rest of the run.

A retry or the menus put him back at his spot. The replay hides him, like the medic. He has no collider and no effect on scoring.

The build embeds `assets/guard.glb` if it is there, and the game leaves him out when it is not.

## Tests

New: `tools/tests/security-guard.js`. On each of the three courses, it checks that:
- the guard is on the deck, at least 1.6 m off the cart's line, and facing the cart while you aim;
- the run goes shout, then chase, then stomp, with the shout, run and stomp clips and the "HEY!" word over his head;
- he never drops below the deck, and gives up within 4.5 s;
- a retry puts him back on watch.

It also checks that he is absent on the skatepark and in Safety Trials.
