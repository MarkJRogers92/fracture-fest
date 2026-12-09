# Fracture Fest 1.26 — changelog

1.26 adds a new character at the Car Wash, a security-camera view of the guard's chase, and a gurney for knockouts.

## Car Wash attendant — `src/56i-attendant.js`, `assets/attendant.glb`

The attendant is a lanky young man in a bright yellow rain poncho, a red work shirt, jeans, tall rubber boots and a red cap. He was made with Meshy: text to 3D, then refined with a texture prompt. The first texture gave him a grey, mask-like face, so the texture was redone with a prompt written for the face. He was rigged at 1.8 m, with four animations:
- idle;
- wave;
- run;
- phone.

He was packed like the guard: one skinned mesh, a 512 px texture and four clips, in 0.7 MB.

**Where.** He stands on the ground at the front corner of the foam pit, on the crowd side, at (5.6, 0, 7.5). He is there in every mode on Suds City Car Wash, Safety Trials included. It's his car wash.

**What he does.**
1. While you aim, he turns to face the cart and waves you in every few seconds.
2. On launch, he waves you off at speed, and a **NEXT!** *full service* comic word pops over his head.
3. He watches the cart, then the rider.
4. Once the rider has been down for 1.4 s (or the run settles), he jogs up to 3.2 m toward them. He stops at the pit's rim and never steps into the foam.
5. He takes out his phone (**UH, BOSS?** *we have a situation*) and keeps facing the rider.

The call comes about 4.5 s after launch, so it happens while the crash camera is still out on the course. The report keeps drawing him for up to 4.5 s of the call, as it does for the medic. A retry or the menus put him back at his spot. The replay hides him, and he has no collider and no effect on scoring.

`loadMeshyRig(id, height, loops)` in `src/56h-guard.js` now loads both the guard and the attendant. It unpacks an embedded GLB, scales it to a person's height, stands it on the ground, and makes an action per clip. Clips not in `loops` play once and hold their last frame.

The build embeds `assets/attendant.glb` if it is there, and the game leaves him out when it is not.

## Security camera on the guard's chase — `src/56h-guard.js`

The guard chases the cart behind your back, so for 3.6 s after his shout a security-camera feed in the bottom-right corner shows the chase. It is a second camera that follows the guard from a raised corner, drawn straight to the screen after the main frame. It has scanlines, a blinking **REC** dot and the caption *CAM 2 · SECURITY*.

The feed shows only while the cart is rolling or the rider is in the air. It is off during a replay and at Performance quality. On narrow screens it sits higher, clear of the touch controls.

## Gurney after a knockout — `src/56e-medic.js`

If the rider is knocked out, the medic runs over pushing a hospital gurney: a chrome frame on wheels, a blue mattress, a sheet and a pillow. She parks it beside the rider and kneels for a look. Then she:
1. turns the gurney back toward where she came from;
2. lifts the rider onto the mattress over one second;
3. wheels them away at a walk for five seconds, and stops.

She wheels back along the path she ran in on, so the gurney stays clear of the crowd and the props. The rider lies on their back on the mattress the whole way. A crash without a knockout brings no gurney, and the replay hides it.

## Tests

New:
- `tools/tests/carwash-attendant.js`. In Arcade and in Safety Trials on the Car Wash, it checks that:
  - the attendant stands on the ground, off the cart's line and facing the cart, and waves while you aim;
  - after the launch his routine runs in order (send, watch, jog, call), with the wave, run and phone clips and the **NEXT!** and **UH, BOSS?** words;
  - he never steps into the pit, and his call comes before the report;
  - he lets the report rest afterwards, and a retry puts him back at his spot.

  It also checks that he is not on the plaza.
- `tools/tests/medic-gurney.js`. After a knockout, it checks that:
  - the gurney comes;
  - the carry-off runs lift, wheel, gone;
  - the rider stays on the mattress, and the gurney stays with the medic;
  - she wheels the rider more than 3 m and then finishes.

  It also checks that a run without a knockout brings no gurney. `FF.face` now reports the rider's face, for that check.

Extended: `security-guard.js` checks that the camera feed starts at the shout, runs for 2–4.5 s, is on screen while it runs, and then goes.
