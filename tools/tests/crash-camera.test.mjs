import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';

const source = readFileSync(new URL('../../src/59h-camera.js', import.meta.url), 'utf8');
const helpers = source.slice(source.indexOf('function crashLead('), source.indexOf('function updateCamera('));
const { crashLead, crashCutWeight } = runInNewContext(helpers + '\n({crashLead, crashCutWeight})', {
  THREE, clamp: (n, a, b) => Math.max(a, Math.min(b, n)),
});

test('Landing lead shrinks for a wall intercept or a narrow screen', () => {
  assert.equal(crashLead(0, 0, false), 0);
  assert.equal(crashLead(1, 1, false), 0);
  assert.equal(crashLead(1, 0, true), crashLead(1, 0, false) / 2);
  assert.ok(crashLead(1, .5, false) > 0);
  assert.ok(crashLead(1, .5, false) < crashLead(1, 0, false));
});

test('Closeups hold then ease to the chase view before their timer expires', () => {
  assert.equal(crashCutWeight(1), 1);
  assert.equal(crashCutWeight(.24), 1);
  assert.equal(crashCutWeight(0), 0);
  assert.equal(crashCutWeight(-.1), 0);
  assert.ok(Math.abs(crashCutWeight(.12) - .5) < 1e-8);
  assert.ok(crashCutWeight(.06) < crashCutWeight(.12));
  assert.ok(crashCutWeight(.18) > crashCutWeight(.12));
});

test('A closeup checks edges in flight and returns to the original side when clear', () => {
  const select = source.slice(source.indexOf('function chooseChaseView('), source.indexOf('const SETTLE_SWAY'));
  const G = { state: 'ragdoll', cut: { t: .8 }, chaseSide: false };
  let blocked = true, edgeChecks = 0;
  const ctx = {
    THREE, G, Aerial: { airborne: () => true }, protectedVenue: () => false,
    CHASE_GAP: .3, CHASE_CROWD: .5, CHASE_CROWD_BACK: .65,
    chaseTurns: [Math.PI / 3], trailingTurns: [0, Math.PI / 3],
    chaseSide: new THREE.Vector3(), candidateSide: new THREE.Vector3(), chaseProbe: new THREE.Vector3(),
    chaseReach: (_p, dir, reach) => blocked && Math.abs(dir.x) < .1 ? .8 : reach,
    chaseCrowded: () => { edgeChecks++; return false; },
    groundAt: () => 0,
  };
  const choose = runInNewContext(select + '\nchooseChaseView', ctx);
  const chest = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3(0, 0, 1);
  assert.ok(choose(chest, direction, 5) > 2);
  assert.equal(G.chaseSide, true);
  assert.ok(ctx.chaseSide.x > .5);
  assert.ok(edgeChecks >= 2, 'the cut checks the direct and shoulder shots');
  blocked = false;
  assert.equal(choose(chest, direction, 5), Infinity);
  assert.equal(G.chaseSide, false);
});

test('Drop framing lifts a low target, protects the head and releases the tilt', () => {
  const camera = new THREE.PerspectiveCamera(54, 390/844, .01, 100);
  const head = new THREE.Vector3(0, .8, -10);
  const frameDrop = runInNewContext(helpers + '\nframeDrop', {
    THREE, camera, innerHeight:844, clamp:THREE.MathUtils.clamp, damp:THREE.MathUtils.damp,
    RB:{head:{translation:()=>head}},
  });
  const state = {fov:camera.fov};
  const target = new THREE.Vector3(0, -3, -10);
  const projectY = p => p.clone().project(camera).y;
  const low = projectY(target);
  frameDrop(state,target,1);
  camera.updateMatrixWorld();
  assert.ok(projectY(target)>low && projectY(target)>-.33);
  assert.ok(projectY(head)<.58);
  camera.quaternion.identity();
  frameDrop(state,new THREE.Vector3(0,-60,-10),1);
  camera.updateMatrixWorld();
  assert.ok(projectY(head)<.58,'a distant target must not displace the rider');
  camera.quaternion.identity();
  frameDrop(state,null,1);
  assert.equal(state.dropTilt,0);
  assert.equal(camera.quaternion.w,1);
});
