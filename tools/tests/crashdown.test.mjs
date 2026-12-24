import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import * as physics from '../../src/modules/crashdown.mjs';
const { dropVelocity, waveSpeed, makeDropTap, WAVE_RADIUS, DROP_RANGE, isDiving } = physics;

test('Crashdown needs a new, short, uninterrupted, neutral press above the course', () => {
  const tap = makeDropTap();
  assert.equal(tap.release(.2, true), false, 'releasing a bail cannot trigger it');
  tap.press(1, true);
  assert.equal(tap.release(1, true), true, 'a press between two ticks is not lost');
  assert.equal(tap.release(1.05, true), false, 'a release is consumed once');
  for (const [start,end,elapsed] of [[false,true,.08],[true,false,.08],[true,true,.27]]) {
    tap.press(2,start);
    assert.equal(tap.release(2+elapsed,end),false);
  }
  tap.press(3, true); tap.cancel();
  assert.equal(tap.release(3.1, true), false, 'direction, foreground loss and cancellation invalidate the whole gesture');
  tap.press(4,true);
  assert.equal(tap.release(4.16,true),true);
});

test('A drop sheds forward speed without reversing direction or slowing a hard fall', () => {
  for (const y of [9,0,-4,-19,-24]) {
    const v = dropVelocity({x:-5,y,z:15});
    assert.ok(v.x < 0 && v.z > 0 && v.z < 3);
    assert.ok(v.y <= -14 && v.y <= y && v.y >= -24);
    assert.ok(Math.abs(v.x/v.z + 1/3) < 1e-6);
  }
});

test('The shockwave is local, bounded and weaker on heavy props', () => {
  assert.ok(waveSpeed(2,.3)>waveSpeed(2,1.2));
  assert.ok(waveSpeed(2,1.2)>waveSpeed(25,1.2));
  assert.ok(waveSpeed(1,.01) <= 9);
  assert.equal(waveSpeed(1,WAVE_RADIUS),0);
  assert.equal(waveSpeed(1,100),0);
  for (const m of [0, -2, NaN, Infinity]) assert.equal(waveSpeed(m,.5),0);
});

test('A dive ends at one impact and rewinds cleanly over its full aiming range', () => {
  const drop = {start: 4, hit: 4.4};
  assert.equal(isDiving(null, 0), false);
  assert.equal(isDiving(drop, 3.99), false);
  assert.equal(isDiving(drop, drop.start), true);
  assert.equal(isDiving(drop, drop.hit), false);
  assert.equal(isDiving(drop, 8), false);
  assert.equal(isDiving(drop, 4.3), true);
  const limit = DROP_RANGE / -dropVelocity({x:0,y:0,z:0}).y;
  assert.ok(isDiving({start:0},limit-.01));
  assert.equal(isDiving({start:0},limit),false);
});

// Use the real query masks and real Rapier bodies. A stub raycast cannot
// tell us if a rider hit their own collider or kicked a prop through a wall.
const read = name => readFileSync(new URL('../../src/'+name+'.js',import.meta.url),'utf8');
const masks = read('40-physics').split('let world =')[0];
const source = read('59a3-crashdown');
const game = masks + source.slice(source.indexOf('const Crashdown =')) + '\n({Crashdown,GRP,groups})';
await RAPIER.init();

function scene(t) {
  const world = new RAPIER.World({x:0,y:0,z:0});
  t.after(()=>world.free());
  const G={state:'ragdoll',aimYaw:0,flightSeconds:.5,simT:.5,releaseT:.5};
  const V3=(...a)=>new Vector3(...a);
  const off={active:false}, neutral=()=>false;
  const RUN={}, RB={}, propBodies=[], surfByHandle=new Map();
  const {Crashdown,GRP,groups}=runInNewContext(game,{
    ...physics, V3, world, RAPIER, G, RUN, RB, ORDER:['chest'], propBodies, surfByHandle,
    Tutorial:off,Daily:off,LaneParty:off,Party:off,Dispatch:off,DoubleTake:off,Studio:off,Wreck:off,Circuit:off,Hall:off,
    isSafety:neutral,brakeInput:neutral,foreAftInput:neutral,steerInput:neutral,groundAt:()=>0,
    Aerial:{airborne:()=>true}, Replay:off, Rebound:{available:neutral}, simClock:1,
    $:()=>({classList:{remove(){}}}),
  });
  function box(group,x,y,z,w=.1,h=.1,d=.1){
    const body=group===GRP.WORLD ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic();
    const b=world.createRigidBody(body.setTranslation(x,y,z));
    const shape=RAPIER.ColliderDesc.cuboid(w,h,d).setMass(2).setCollisionGroups(groups(group,0xffff));
    const c=world.createCollider(shape,b);
    if(group===GRP.PROPS)propBodies.push({b,mesh:{visible:true},pr:{}});
    return c;
  }
  RB.chest=box(GRP.RIDER,0,6,0).parent();
  const floor=box(GRP.WORLD,0,-.1,0,10,.1,10);
  Crashdown.begin(true);
  return {world,G,RUN,RB,propBodies,GRP,box,floor,Crashdown,V3};
}

test('A raised deck can close the window even with open space below it',t=>{
  const {world,GRP,box,Crashdown,RUN}=scene(t);
  const deck=box(GRP.WORLD,0,5,0,2,.1,2);
  world.step();
  assert.equal(Crashdown.press(),false);
  world.removeRigidBody(deck.parent());
  box(GRP.CART,0,5,0);
  const crate=box(GRP.PROPS,0,3,0);
  world.step();
  assert.ok(Crashdown.press());
  Crashdown.release();
  assert.ok(Math.abs(RUN.crashdown.target.point.y-3.1)<1e-4,'only the crate should intercept the query');
  assert.ok(crate.parent().isDynamic());
});

test('The wave respects a solid wall, ignores set pieces and fires once',t=>{
  const {world,G,RUN,RB,propBodies,GRP,box,floor,Crashdown,V3}=scene(t);
  box(GRP.WORLD,1,.8,0,.1,.8,2);
  const behind=box(GRP.PROPS,1.5,.25,0).parent();
  const clear=box(GRP.PROPS,-1.5,.25,0).parent();
  const rig=box(GRP.PROPS,0,.25,1.5).parent();
  propBodies.at(-1).pr.setPiece=true;
  world.step();
  assert.ok(Crashdown.press());
  Crashdown.release();
  G.simT+=.4;
  RB.chest.setTranslation(V3(0,.1,0),true);
  const hit=new Map([['chest',{dv:10,other:floor.handle,into:V3(0,-1,0),surf:{name:'Deck'}}]]);
  Crashdown.contact(hit);
  assert.equal(RUN.crashdown.count,1);
  const surface=floor.projectPoint(RB.chest.translation(),false).point;
  assert.ok(RUN.crashdown.point.equals(surface),'the burst must originate on the struck collider');
  assert.equal(behind.linvel().x,0);
  assert.equal(rig.linvel().z,0);
  const speed=clear.linvel().x;
  assert.ok(speed<0 && clear.linvel().y>0);
  Crashdown.contact(hit);
  assert.equal(clear.linvel().x,speed);
});
