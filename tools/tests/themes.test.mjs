// Exercise the actual Three geometry and materials, without a browser or GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../src/modules/seeded-random.mjs';

function fixture() {
  const slots = new Map(), data = new Map(), tint = {}, labels = [];
  const element = () => ({
    append(){}, after(){}, querySelector:element, setAttribute(k,v){this[k]=v;},
    getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},strokeRect(){},fillText(t){labels.push(t);}}),
  });
  function $(id) { if(!slots.has(id))slots.set(id,element()); return slots.get(id); }
  const world = {
    THREE,mergeGeometries,seededRandom,$,
    V3:(...args)=>new THREE.Vector3(...args),clamp:THREE.MathUtils.clamp,groundAt:()=>0,
    INK_DEPTH:{polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-3},
    Look:{bake(){},shaded:m=>m},MAT:{pavers:{roughness:.86,envMapIntensity:1}},
    Lighting:{PRESETS:{sunset:{},dusk:{}},venueStyle(p){tint.p=p;}},
    scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),settings:{quality:'balanced',motion:false},
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
    document:{createElement:element,head:element()},
    Career:{viewing:false,active:false},activeCourse:{id:'plaza'},isSafety:()=>false
  };
  const theme = runInNewContext(readFileSync(new URL('../../src/59s-themes.js',import.meta.url),'utf8')+'\nThemes;', world);
  return {world,theme,tint,data,labels};
}
test('All ten visual sets use finite geometry, four to five draw groups and one active venue',()=>{
  const {world:w,theme,tint,data,labels}=fixture();
  const names = new Set();
  theme.sync();
  assert.equal(w.scene.children.length,0);
  theme.set(true,false);
  assert.equal(data.size,0);
  let last,disposed=0;
  for(const id of ['plaza','loading-dock','garage','carwash','mall','airport','barn','ramp','bowling','skatepark']) {
    w.activeCourse.id=id; theme.sync();theme.hit(9);theme.update(.2);
    assert.ok(theme.active); names.add(theme.name);assert.equal(tint.p.id,id);
    assert.equal(w.scene.children.length,1);
    const root=w.scene.children[0];
    assert.equal(root.name,'after-hours-'+id);
    if(last)assert.equal(last.parent,null);
    assert.ok([4,5].includes(root.children.length));
    for(const mesh of root.children){
      assert.ok(mesh.geometry.attributes.position.count>0);
      for(const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
      if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      mesh.geometry.addEventListener('dispose',()=>disposed++);
    }
    last=root;
  }
  assert.equal(names.size,10);
  assert.equal(labels.length,20);
  assert.ok(labels.every(t=>typeof t==='string' && t.length>3));
  theme.toggle();
  assert.equal(disposed,47);
  assert.equal(tint.p,null);assert.equal(w.scene.children.length,0);
  assert.equal(data.get('ff-after-hours-v1'),'0');
});
test('Quality and motion changes remove particle draws, and Safety restores defaults',()=>{
  const {world:w,theme,tint}=fixture();
  theme.toggle();
  const root=()=>w.scene.children[0];
  assert.equal(root().children.at(-1).count,440);
  assert.equal(w.MAT.pavers.roughness,.32);
  w.settings.quality='performance';theme.sync();
  assert.equal(root().children.at(-1).count,220);
  w.settings.quality='stable';theme.sync();
  assert.equal(root().children.length,4);
  w.settings.motion=true;w.settings.quality='balanced';theme.sync();
  assert.equal(root().children.length,4);
  w.isSafety=()=>true;theme.sync();
  assert.equal(theme.on,true);assert.equal(theme.active,false);
  assert.equal(w.MAT.pavers.roughness,.86);assert.equal(w.scene.children.length,0);
  assert.equal(tint.p,null);
  w.isSafety=()=>false;theme.sync();assert.ok(theme.active);
  w.Career.viewing=true;theme.sync();assert.equal(theme.active,false);
});
