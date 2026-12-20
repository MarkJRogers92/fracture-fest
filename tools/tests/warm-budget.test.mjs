import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import * as THREE from 'three';

const source = readFileSync(new URL('../../src/14-warm.js', import.meta.url), 'utf8');

test('a slow scene scan still lets a single off-screen batch make progress', () => {
  const scene = new THREE.Scene(), overlayScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(), hidden = new THREE.Group();
  hidden.visible = false;
  scene.add(hidden);
  scene.environment = new THREE.Texture();
  for (let i = 0; i < 25; i++) hidden.add(new THREE.Mesh());
  const fan = new THREE.SkinnedMesh();
  hidden.add(fan);
  overlayScene.add(new THREE.Sprite());
  overlayScene.children[0].visible = false;
  const previous = {}, batches = [];
  let target = previous, ms = 0;
  const renderer = {
    shadowMap: { enabled: false },
    getRenderTarget: () => target,
    setRenderTarget: value => { target = value; },
    render(world, eye) {
      assert.notEqual(target, previous);
      const batch = [];
      world.traverseVisible(o => { if (o.material && o.layers.test(eye.layers)) batch.push(o.id); });
      batches.push(batch);
    },
  };
  // Traversing the scene takes longer than the budget on every call.
  const warm = vm.runInNewContext(source + '\nWarm', {
    scene, overlayScene, camera, renderer, THREE, performance: { now: () => (ms += 14) },
  });
  warm.soon();
  for (let n = 0; n < 10 && warm.pending; n++) {
    const before = batches.length;
    warm.run(undefined, 10);
    assert.equal(batches.length, before + 1, 'draw one batch, then yield when over budget');
    assert.equal(target, previous);
    assert.equal(hidden.visible, false);
    assert.ok(hidden.children.every(o => o.layers.mask === 1 && o.frustumCulled));
    assert.equal(overlayScene.children[0].visible, false);
  }
  assert.equal(warm.pending, false);
  assert.deepEqual(batches[0], [overlayScene.children[0].id], 'warm the shared popup sprite before the long course queue');
  assert.ok(batches[1].includes(fan.id), 'warm the fan in the first scene batch');
  assert.equal(new Set(batches.flat()).size, 27);
  const count = batches.length;
  warm.run();
  assert.equal(batches.length, count, 'already warm objects stay out of the queue');
  scene.environment = new THREE.Texture();
  warm.run();
  assert.equal(batches.length, count, 'new reflection pixels use the same shader');
  scene.environment.mapping = THREE.CubeUVReflectionMapping;
  warm.run();
  assert.ok(batches.length > count, 'a different mapping requires fresh shaders');
});

test('cached scenery is skipped even during the X-ray material snapshot',()=>{
  const scene=new THREE.Scene(), overlayScene=new THREE.Scene(), camera=new THREE.PerspectiveCamera();
  const cached=new THREE.Group(), skipped=new THREE.Mesh();
  cached.visible=false;
  cached.add(skipped);
  scene.add(cached);
  let reads=0, draws=0;
  const original=skipped.material;
  Object.defineProperty(skipped,'material',{get(){reads++;return original}});
  const live=new THREE.Mesh(new THREE.BoxGeometry(),[new THREE.MeshBasicMaterial(),null,new THREE.MeshBasicMaterial()]);
  live.visible=false;scene.add(live);
  const renderer={shadowMap:{},getRenderTarget:()=>null,setRenderTarget(){},render(){draws++}};
  const warm=vm.runInNewContext(source+'\nWarm',{THREE,scene,overlayScene,camera,renderer,performance});
  warm.look(()=>{});
  warm.run(o=>o===cached,Infinity);
  assert.equal(reads,0);
  assert.equal(draws,1);
  warm.run(o=>o===cached,Infinity);
  assert.equal(draws,1);
  warm.run(undefined,Infinity);
  assert.ok(reads>0);
  assert.equal(draws,2);
});
