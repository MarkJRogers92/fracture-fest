import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Exercise the actual GLB weights, game pose, retargeting and forward kinematics
// without a browser. Skip textures, which require a DOM image decoder.
const read = path => readFileSync(new URL('../../'+path,import.meta.url));
const rider = read('src/30-rider.js').toString(), skin = read('src/35-meshy-rider.js').toString();
const bind = new Function('THREE','root',`
const V3 = (...a) => new THREE.Vector3(...a), _v = V3();
${rider.slice(0,rider.indexOf('const partType'))}
${rider.slice(rider.indexOf('const RIDER_IN_CART'))}
const RV = {};
solvePose(RIDER_IN_CART,new THREE.Quaternion(),SEAT_POSE);
for (const k of ORDER) RV[k]={g:{position:FK[k].p, quaternion:FK[k].q}};
${skin.slice(skin.indexOf('const mapped'),skin.indexOf('// Both imported'))}
let mesh, bindings;
${skin.slice(skin.indexOf('function relaxFingers'),skin.indexOf('    standard = Look.rim'))}
  const Mutators = {headScale:()=>1};
  ${skin.slice(skin.indexOf('    for (const entry of bindings)'),skin.indexOf('    model.updateMatrixWorld(true)'))}
}
bindModel(root);
root.updateMatrixWorld(true);
return mesh;
`);

for (const id of ['rider','patient']) test(id+' cart fit', async () => {
  const data = read('assets/'+id+'.glb');
  const end = 20 + data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20,end).toString());
  json.materials = json.materials.map(()=>({}));
  const buf = Buffer.from(JSON.stringify(json).padEnd(end-20));
  assert.equal(buf.length,end-20);
  buf.copy(data,20);
  const {scene} = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const mesh = bind(THREE,scene);
  const p = new THREE.Vector3(), geo=mesh.geometry;
  for (const side of ['Left','Right']) {
    const foot = new THREE.Box3(), hand = new THREE.Box3();
    for (let i=0; i<geo.attributes.position.count;i++) {
      const bone = mesh.skeleton.bones[geo.attributes.skinIndex.getX(i)].name;
      const box = bone===side+'Foot'||bone===side+'ToeBase' ? foot : bone===side+'Hand' ? hand : null;
      if (box) box.expandByPoint(mesh.localToWorld(mesh.getVertexPosition(i,p)));
    }
    assert.ok(!foot.isEmpty() && foot.max.z < .43 && foot.min.y > .46, 'shoe inside basket');
    assert.ok(!hand.isEmpty() && hand.distanceToPoint(new THREE.Vector3(side==='Left'?.32:-.32,.96,hand.getCenter(p).z)) < .05,'hand within 5 cm of rail');
  }
});
