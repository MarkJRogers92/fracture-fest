// Exercise the ordinary game cart colliders and the stunt state machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
await RAPIER.init();
const file=id=>readFileSync(new URL('../../src/'+id+'.js',import.meta.url),'utf8');
const src=file('59a-style')+'\n'+file('59t-moves')+'\n;Freestyle';
const car=file('40-physics').split('  // ---- rider ----')[0]+'}\nbuildPhysics(); ({cartBody,world,eq})';
const h=1/120;
const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
function rig(t) {
  const activeCourse={start:{x:0,y:0,z:-17},lip:0};
  const {world,cartBody,eq}=runInNewContext(car,{RAPIER,STATIC:[{desc:RAPIER.ColliderDesc.cuboid(50,.3,50).setTranslation(0,-.3,0)}],activeCourse,Mutators:{gravity:()=>-9.81},Vehicles:{current:{angularDamping:1,id:'cart'},colliders:()=>null},SURF:{cart:{}}});
  world.timestep=h;
  t.after(()=>{eq.free();world.free()});
  cartBody.setLinvel({x:0,y:0,z:10},true);
  const RB={}, ORDER=['chest','pelvis','shinR','shinL','forearmL','forearmR'];
  for(const [i,k] of ORDER.entries()){
    const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,25+i,0));
    world.createCollider(RAPIER.ColliderDesc.ball(.1).setMass(3),b);
    RB[k]=b;
  }
  const G={simT:0,state:'rolling',aimYaw:0}, RUN={style:{rebounds:0},aftertouch:{},score:0};
  const input={side:0,lean:0,held:false,air:true,flail:false};
  const Circuit={active:false}, HUD={card(){}};
  const context={G,RUN,HUD,AU:{},activeCourse,cartBody,RB,ORDER,Circuit,clamp,
    Aerial:{airborne:()=>input.air,read:()=>input},
    V3:(...p)=>new THREE.Vector3(...p),groundAt:()=>0,cartOnGround:()=>true,
    steerInput:()=>input.side,foreAftInput:()=>input.lean,brakeInput:()=>input.held};
  const fs=runInNewContext(src,context);
  function advance(count){
    for(let i=0;i<count;i++){
      if(G.state==='rolling' && input.side)
        cartBody.applyImpulse({x:-4.2*h*input.side*cartBody.mass(),y:0,z:0},true);
      fs.step(h);world.step();eq.clear();G.simT+=h;
    }
  }
  return {fs,G,RUN,RB,Circuit,cartBody,advance,input};
}
test('Wheelie lifts the real cart without tipping. Vault commits at bail, then pays once.', t=>{
  const {fs,G,RUN,RB,cartBody,advance,input}=rig(t);
  fs.reset();input.lean=-1;advance(95);
  assert.deepEqual([...RUN.freestyle.moves],['wheelie']);
  const q=cartBody.rotation();
  assert.ok(q.x<-.04 && q.x>-.20,'pitch quaternion x '+q.x);
  fs.commit();G.bailQueued=true;input.lean=0;advance(32);
  const v=RB.chest.linvel().y;
  fs.bail(true,0);
  assert.ok(Math.abs((RB.chest.linvel().y-v)-1.55)<.001);
  assert.equal(RUN.score,250+450*1.5);
});
test('Powerslide, split cart and rider, grab and finish a full flip',t=>{
  const {fs,G,RUN,cartBody,advance,input,RB}=rig(t);
  fs.reset();input.held=true;input.side=1;
  advance(48);assert.deepEqual([...RUN.freestyle.moves],['drift']);
  RUN.style.launch='side';
  const vx=cartBody.linvel().x;
  fs.commit();fs.bail(true,1);G.state='ragdoll';
  assert.ok(cartBody.linvel().x-vx>4.15);
  RUN.style.pose='tuck';RUN.style.poseTime=.16;advance(5);
  assert.deepEqual([...RUN.freestyle.moves],['drift','split','grab']);
  RUN.style.pose=null;input.flail=true;
  for (const b of [RB.chest,RB.pelvis]) b.setAngvel({x:8,y:0,z:0},true);
  advance(45);assert.ok(!RUN.freestyle.moves.includes('cork'));
  advance(55);assert.equal(RUN.freestyle.moves.at(-1),'cork');
  assert.equal(RUN.score,300+550*1.5+600*2+1000*2.5);
});
test('Ordinary steering stays passive. Floor Burn requires travel, and a rebound takes priority.', t=>{
  const {fs,G,RUN,advance,input,RB}=rig(t);
  fs.reset();input.side=-1;advance(50);
  assert.equal(RUN.score,0);
  G.state='ragdoll'; G.wantsFlail=true;
  const roll=RUN.aftertouch.roll={start:G.simT,x:0,z:0,dx:1,dz:0};
  advance(7);assert.equal(RUN.score,0);
  RUN.style.rebounds++;
  RB.pelvis.setTranslation({x:1.5,y:6,z:0},true);advance(5);
  assert.equal(RUN.score,0);
  RUN.aftertouch.roll={start:G.simT,x:1.5,z:0,dx:1,dz:0};
  advance(5);assert.equal(RUN.score,0);
  RB.pelvis.setTranslation({x:3,y:6,z:0},true);
  advance(5);assert.equal(RUN.score,450);
});
test('Circuit and non-Aftertouch runs are untouched',t=>{
  const {fs,Circuit,RUN}=rig(t);
  Circuit.active=true;fs.reset();assert.ok(!RUN.freestyle);
  Circuit.active=false;RUN.aftertouch=null;fs.reset();assert.ok(!RUN.freestyle);
});
