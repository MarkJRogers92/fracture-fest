import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import RAPIER from '@dimforge/rapier3d-compat';

const src=readFileSync(new URL('../../src/59w-effects.js',import.meta.url),'utf8');
await RAPIER.init();
function stage(id,speed){
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  world.timestep=1/120;
  const simple=()=>world.createRigidBody(RAPIER.RigidBodyDesc.dynamic());
  const cartBody=simple();
  world.createCollider(RAPIER.ColliderDesc.cuboid(95,1,95).setTranslation(0,-1,0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(.28,.32,.48).setTranslation(0,.32,0).setFriction(.08),cartBody);
  const env={RAPIER,THREE,world,cartBody,mergeGeometries,propBodies:[],V3:(...a)=>new THREE.Vector3(...a),
    G:{h:1/120,simT:0,riderAttached:true,state:'rolling'},Circuit:{},Tutorial:{},RUN:{aftertouch:{},score:0,wrecks:0},
    surfByHandle:new Map(),GRP:{WORLD:1,CART:4,RIDER:2},groups:(member,filter)=>member<<16|filter,
    Vehicles:{current:{id:'cart'}},cartWheelPositions:[[-.24,-.37],[.24,-.37]],makeTex:()=>new THREE.Texture(),
    scene:new THREE.Scene(),std:(color,roughness,metalness,opts)=>new THREE.MeshStandardMaterial({color,roughness,metalness,...opts}),
    isSafety:()=>false,activeCourse:{id},HUD:{card(){}},SFX:{play(){}},settings:{},groundAt:()=>0,clamp:THREE.MathUtils.clamp};
  const {Backlot,SurfaceFX}=runInNewContext(src+'\n;({Backlot,SurfaceFX})',env);
  const log=[];
  Backlot.reset(log);SurfaceFX.reset(log);
  const {x,z}=log.backlot??{x:0,z:5};
  cartBody.setTranslation({x,y:.005,z:z-1.57},true);
  cartBody.setLinvel({x:id==='splash'?4:0,y:0,z:speed},true);
  const step=n=>{
    for(let i=0;i<n;i++){
      world.step();env.G.simT+=env.G.h;Backlot.enter(log,()=>[],()=>{});SurfaceFX.step();
    }
    draw(env.G.simT);
  };
  const draw=t=>{Backlot.draw(log,t);SurfaceFX.draw(log,t)};
  return {env,step,log,draw};
}
test('A crawl hits the solid shutter. A fast pass opens it and receives just one spring assist.',()=>{
  for(const id of ['plaza','loading-dock','carwash']){
    for(const speed of [1.9,12]){
      const {env,step,log,draw}=stage(id,speed);
      try{
        step(125);
        const door=env.scene.children.find(o=>o.name.startsWith('Backlot /')).children[2];
        if(speed<2){
          assert.ok(env.cartBody.translation().z<log.backlot.z&&door.visible);
          assert.equal(env.RUN.score,0);
        }else{
          assert.equal(log.length,1);
          assert.equal(env.RUN.score,1900);
          assert.ok(env.cartBody.translation().z>log.backlot.z+3);
          assert.ok(!door.visible);
          draw(0);assert.ok(door.visible);
          draw(1);assert.ok(!door.visible);
        }
      }finally{env.world.free()}
    }
  }
});
test('Water spray and wheel contact paths scrub independently from persistent debris',()=>{
  const {env,step,draw}=stage('splash',5);
  try{
    step(25);
    const counts=()=>env.scene.children.map(m=>m.count);
    const before=counts();assert.ok(before.every(c=>c>0));
    draw(0);assert.deepEqual(counts(),[0,0,0]);
    draw(env.G.simT);assert.deepEqual(counts(),before);
    env.settings.motion=true;draw(env.G.simT);
    assert.deepEqual(counts(),[before[0],0,0]);
  }finally{env.world.free()}
});
