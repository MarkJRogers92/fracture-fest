// The Road trip's own ramps and the modelled scenery. Both are looks only, so these check that every venue has
// its set, that every model a venue asks for exists and is well formed, and that neither can touch the physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { sceneryData } from '../../src/modules/scenery-data.mjs';

const read = name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8');
const roadshow = read('29b-roadshow.js'), worlds = read('29c-worlds.js'), ramps = read('29a-ramps.js'), scenery = read('13-scenery.js');
const venues = Object.fromEntries([roadshow, worlds].flatMap(src => [...src.matchAll(/^\s{4}(\w+):\['([^']+)','/gm)]).map(m => [m[1], m[2]]));

test('Every Road trip venue has its own ramp and its own sun', () => {
  assert.equal(Object.keys(venues).length, 17, Object.keys(venues).join(' '));
  const keys = read('11-lighting.js').match(/const KEYS = \{([\s\S]*?)\};/)[1];
  for (const id of Object.keys(venues)) {
    assert.match(ramps, new RegExp(`^\\s+${id}: \\{`, 'm'), id + ' has no ramp design');
    const angle = Number(keys.match(new RegExp(`\\b${id}: (-?[\\d.]+)`))?.[1]);
    // 0 is straight ahead of the rider: glare on the floor and every near face in the shade.
    assert.ok(Math.abs(angle) > 1.9 && Math.abs(angle) < 2.7, `${id} is lit from ${angle}`);
  }
});

test('Models are whole: sizes match their data and every triangle points at a real corner', () => {
  for (const [name, { size, ...parts }] of Object.entries(sceneryData)) {
    assert.ok(size > 0 && Object.keys(parts).length, name);
    for (const [kind, [vertices, indices, text]] of Object.entries(parts)) {
      const bytes = Buffer.from(text, 'base64');
      assert.equal(bytes.length, vertices * 6 + indices * 2 + vertices * 7, `${name} ${kind}`);
      assert.equal(indices % 3, 0);
      for (let i = 0; i < indices; i++) assert.ok(bytes.readUInt16LE(vertices * 6 + i * 2) < vertices, `${name} ${kind} corner ${i}`);
    }
  }
});

test('Every model a course places exists', () => {
  const asked = [roadshow, worlds, read('19-backdrop.js')].flatMap(src => [...src.matchAll(/Scenery\.(?:place|whole)\(([^)]*)/g)])
    .flatMap(m => [...m[1].split(',')[0].matchAll(/(?<!===?)'(\w+)'/g)].map(n => n[1]));
  assert.ok(new Set(asked).size > 6, 'found ' + [...new Set(asked)]);
  for (const name of asked) assert.ok(sceneryData[name], name);
});

test('Ramps and scenery never add physics or draw from the seeded generators', () => {
  for (const [name, src] of Object.entries({ ramps, scenery })) assert.doesNotMatch(src, /RAPIER|Collider|staticBox|staticCyl|layoutRandom|runRandom/, name);
});

test('A model leaves the course footprint alone unless its caller gives it a width', () => {
  // The solid hills are laid out from the footprint, so a leaf that stuck out would move the ground.
  const env = { THREE, sceneryData, atob, FOOT: [], MAT: {}, _v: new THREE.Vector3(), std: () => ({}), mergeGeometries: g => g[0] };
  env.addStatic = () => { if (env.FOOT) env.FOOT.push('model'); };
  const Scenery = runInNewContext(scenery.replace(/^import .*$/m, '') + '\n;Scenery', env);
  Scenery.place('pine', 15, 0, 3);
  assert.equal(env.FOOT.length, 0);
  Scenery.place('pine', 15, 0, 3, { reach: 2 });
  assert.deepEqual([...env.FOOT.map(b => [...b])], [[13, 17, 1, 5]]);
});
