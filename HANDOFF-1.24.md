# Fracture Fest 1.24 — changelog

1.24 is a crowd release. It adds two more Meshy fans, rebuilds the block spectators so they sit better next to the fans, and gives a few of them cardboard signs.

## 1. Two more Meshy fans — `assets/fan-d.glb`, `assets/fan-e.glb`, `src/59d2-fans.js`

The front row now draws from five fans instead of three:
- **fan d**: a nurse in pink scrubs with a lanyard;
- **fan e**: a teenager in a red hoodie with a painted face.

Both were made with Meshy (text to 3D, then rigging and three animations each: idle, cheer and ooh). They were packed into the same single-mesh, three-clip GLB layout as fans a to c, with 512 px textures, at 360 KB and 436 KB.

- `Fans` cycles through all five kinds.
- The front row holds up to 10 fans on Quality and Balanced, and 5 on Performance.
- `tools/build.mjs` embeds every `fan-*.glb` it finds and skips any that are missing.

## 2. Better block spectators — `src/59d-crowd.js`

The rest of the crowd used to be a capsule on a single dark block, with stick arms. Each figure now has:
- two legs, a waist and darker shoes;
- a flatter chest;
- a nose, so you can see which way they face;
- hair in six colours, with about one in ten bald;
- sleeves in the shirt colour (about two thirds of them) or bare arms;
- hands.

Each part is a few shapes merged into one geometry, and the shoes are darkened with a per-vertex shade. The crowd is now six instanced draw calls instead of four. The animation is unchanged: the hair follows the head, and the hands follow the arms.

## 3. Cardboard signs — `src/59d-crowd.js`

Up to nine spectators in the back two rows hold a sign over their heads (four on Performance). The messages are *OUCH!*, *10/10*, *SEND IT*, *DO A FLIP*, *MORE BONES*, *CALL 911*, *HI MOM!*, *NICE BAIL*, *FULL SEND*, *ER VIP*, *I ♥ CARTS* and *AGAIN!*. No two signs on a course say the same thing.

- All twelve messages are drawn once into one canvas atlas: poster board or cardboard, in black, red or blue marker. The atlas's last cell is plain cardboard, used for the sign's edges.
- Each sign is one mesh with one shared material, so a course adds at most nine draw calls.
- Holders keep both hands on the sign through every mood. The cheer hop bounces it, and an "ooh" tips it back with the body.
- Meshy fans never hold signs, because fans only stand in the front row.

`Crowd.people` now exposes the placed spectators, for tests.

## Tests

`tools/tests/carwash-fans.js` now:
- expects every embedded fan kind to appear (five), rather than a fixed count;
- checks the signs: two to nine holders, none in the front row and none a fan, no repeated message, and each board held 1.7–2.6 m up while idle, cheering and after an "ooh".
