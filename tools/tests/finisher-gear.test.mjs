// No renderer is needed for unlock rules or rig geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const source = name => readFileSync(new URL('../../src/'+name, import.meta.url),'utf8');

test('Hall rewards count distinct finishers and both survive startup before Hall is loaded',()=>{
  const data=new Map(), ctx={
    localStorage:{getItem:key=>data.get(key)??null,setItem:(key,val)=>data.set(key,val)},
    addEventListener(){},
  };
  const boot=()=>runInNewContext(source('54b-wardrobe.js')+'\nWardrobe', {...ctx});
  const wardrobe=boot();
  assert.equal(wardrobe.owned('scarf'),false);
  assert.equal(wardrobe.wear('victory','hat'),false);
  const medals={self:6};
  const update=()=>data.set('ff-hall-v1',JSON.stringify({medals}));
  update();
  assert.equal(wardrobe.owned('scarf'),true);
  assert.equal(wardrobe.wear('scarf','back'),true);
  assert.equal(wardrobe.owned('victory'),false);
  assert.equal(wardrobe.buy('victory'),'locked');
  Object.assign(medals,{flip:2,window:1,clean:3,send:2});update();
  assert.equal(wardrobe.wear('victory','hat'),true);
  assert.deepEqual({...boot().worn()},{hat:'victory',back:'scarf',film:'navy'});
  data.set('ff-hall-v1','{"medals":[1,2,3,4,5]}');
  assert.equal(boot().owned('scarf'),false);
  ctx.Hall={unlocked:()=>5};
  assert.equal(boot().owned('victory'),true);
});

test('finisher props fit the head and the chest in all supported poses',()=>{
  const src=source('59i-outfits.js').replace(/^import .*$/m,'').split('  // the Meshy showpieces replace')[0];
  const group=()=>new THREE.Group(), RV={chest:{g:group()},head:{g:group()}};
  const {items,refit}=runInNewContext(src+'\n return {items,refit};})(); Outfits;',{
    THREE, mergeGeometries, RoundedBoxGeometry, RV, Look:{rim(){}}, V3:(...v)=>new THREE.Vector3(...v),
    std:(color,roughness=.7,metalness=0,extra)=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra}),
    phys:(color,params)=>new THREE.MeshPhysicalMaterial({color,...params}),
  });
  for(const key of ['classic','meshy','patient','protected','classic']){
    refit(items.victory,key,'seated');
    const box=new THREE.Box3().setFromObject(items.victory.group,true);
    assert.ok(box.max.y>.13&&box.max.y<.25&&box.min.y>-.11,key);
    assert.equal(items.victory.group.parent,RV.head.g);
  }
  for(const pose of ['seated','supine','seated']){
    refit(items.scarf,'classic',pose);
    const {free,rest}=items.scarf.anim.cloth;
    assert.ok(free.every(x=>x>=0&&x<=1));
    assert.ok(rest.every(Number.isFinite));
    assert.ok(free.includes(1)&&free.includes(0));
    assert.equal(items.scarf.group.parent,RV.chest.g);
  }
});
