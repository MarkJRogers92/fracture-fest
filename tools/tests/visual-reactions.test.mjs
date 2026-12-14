// Exercise the live Three.js geometry and camera-independent crowd state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const source = name=>readFileSync(new URL('../../src/'+name, import.meta.url),'utf8');
const V3=(...n)=>new THREE.Vector3(...n);
const clamp=THREE.MathUtils.clamp;
const groundAt=()=>0;
const document={createElement(){
  const noop=()=>{};
  const draw={createRadialGradient:()=>({addColorStop:noop}),measureText:()=>({width:100}),
    fillRect:noop,strokeRect:noop,save:noop,translate:noop,rotate:noop,fillText:noop,restore:noop};
  return {getContext:()=>draw};
}};
function setup() {
  const scene=new THREE.Scene(), settings={quality:'balanced',impactDetail:'graphic',motion:false};
  const ctx={THREE,V3,clamp,scene,document,settings,activeCourse:{id:'test',lip:0},groundAt,
    SUN_DIR:V3(.8,.6,0),sun:{color:new THREE.Color(0xffaac4)}};
  ctx.Look=runInNewContext(source('12-look.js')+'\nLook',ctx);
  return ctx;
}

test('contacts stay attached to a ramp, spread away from the light and fade independently',()=>{
  const ctx=setup(), {Look,scene}=ctx;
  ctx.groundAt=(_x,z)=>z*.25;
  const shoe=new THREE.Object3D();
  scene.add(shoe);
  Look.contact.add(shoe,.16,'foot',{rest:.065,fade:.47,weight:.75});
  shoe.position.set(0,.065,0);
  Look.update();
  const m=new THREE.Matrix4();
  Look.contactMesh.getMatrixAt(0,m);
  assert.ok(m.elements[12]<0);
  for (const x of [-.5,.5])for(const z of [-.5,.5]){
    const p=V3(x,0,z).applyMatrix4(m);
    assert.ok(Math.abs(p.y-.25*p.z-.015)<1e-5);
  }
  assert.equal(Look.contactMesh.geometry.attributes.aShade.getX(0),.75);
  shoe.position.y=.6;
  Look.update();
  assert.equal(Look.contactMesh.count,0);
});

test('both imported faces retain the wear hook target and use their own brow and jaw positions',()=>{
  const src=source('35-meshy-rider.js');
  const {rigFace}=runInNewContext(src.slice(src.indexOf('  const expression ='),src.indexOf('  const skinnedVertex ='))+'\n({rigFace})',{THREE});
  const {Look}=setup();
  for(const patient of [false,true]){
    const mat=Look.rim(new THREE.MeshStandardMaterial());
    rigFace(mat,patient);
    const sh={...THREE.ShaderLib.standard,uniforms:{}};
    mat.onBeforeCompile(sh,{});
    assert.equal(sh.uniforms.ffFeatures.value.y,patient?1.526:1.503);
    assert.equal(sh.uniforms.ffFeatures.value.w,+patient);
    assert.match(sh.vertexShader,/transformed = ffAct\(transformed\)/);
    assert.match(sh.fragmentShader,/ffPortrait\(diffuseColor.rgb,roughnessFactor\)/);
    assert.match(sh.fragmentShader,/lookSun/);
    assert.ok(sh.fragmentShader.includes('#include <color_fragment>'));
  }
});

test('runners use clear routes, key their sprints to a replay and stop with reduced motion',()=>{
  const ctx=setup(), group=new THREE.Group();
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial());
  group.add(floor);ctx.scene.add(group);group.updateMatrixWorld(true);
  let seed=159;
  const rng=()=>((seed=seed*16807%2147483647)-1)/2147483646;
  const math=Object.create(Math);math.random=rng;
  const t=V3(0,1,7);
  const chest={translation:()=>t,linvel:()=>V3(6,0,0)};
  Object.assign(ctx,{courseGroup:group,mergeGeometries,Math:math,MAXANI:1,Fans:{ready:false},
    rand:(lo,hi)=>lo+(hi-lo)*rng(),pick:a=>a[0],damp:THREE.MathUtils.damp,
    RUN:{hype:0},G:{state:'ragdoll',simT:0},RB:{chest},RV:{chest:{g:{position:t}}},CrashKit:{wave:()=>null},
    performance:{now:()=>0},isSafety:()=>false});
  const crowd=runInNewContext(source('59d-crowd.js')+'\nCrowd',ctx);
  crowd.update(.01);
  const s=crowd.people.find(p=>p.exit);
  assert.ok(s,'at least one open escape lane');
  t.set(s.x-3,1,s.z);crowd.update(.01,.1);
  t.set(0,1,0);crowd.update(.01,1.2);
  const range=()=>Math.hypot(s.x-s.foot.position.x,s.z-s.foot.position.z);
  const away=range();
  assert.ok(away>1.4);
  const events=[];crowd.record(events);
  crowd.update(0,0,events);assert.equal(range(),0);
  crowd.update(0,1.2,events);assert.equal(range(),away);
  crowd.update(0,1.2,[]);assert.equal(range(),0);
  ctx.settings.motion=true;crowd.update(0,1.2,events);assert.equal(range(),0);
  ctx.settings.motion=false;ctx.RUN={hype:0};crowd.update(.01,1.2);assert.equal(range(),0);
  const legs=group.getObjectByName('crowd-legs');
  assert.equal(legs.count,crowd.people.length*2);
  assert.ok(legs.instanceMatrix.array.every(Number.isFinite));
});

test('stationary replay poses never accumulate a spectator head tilt',()=>{
  const src=source('59d2-fans.js');
  const gaze=runInNewContext(src.slice(src.indexOf('  function gaze'),src.indexOf('  // unpack them once'))+'\ngaze',{});
  const head=new THREE.Bone(), f={head,pose:head.quaternion.clone()};
  for(let i=0;i<200;i++) gaze(f,.35,0);
  assert.ok(Math.abs(head.rotation.x-.35)<1e-6);
  gaze(f,0,0);
  assert.ok(Math.abs(head.rotation.x)<1e-6);
});

import {programs} from './rider-program.mjs';
test('rider and patient shader hooks keep preprocessor directives on their own lines', () => {
  for (const patient of [false,true]) {
    const {vertex,fragment} = programs(patient);
    assert.ok(vertex.includes('USE_SKINNING') && fragment.includes('ffFeatures') && fragment.includes('lookSun'));
    for (const source of [vertex,fragment]) {
      const glued = source.split('\n').find(line => /\S\s*#(?:define|include|ifdef|if|endif|extension)\b/.test(line));
      assert.equal(glued,undefined);
    }
  }
});

test('a contact shadow tilts with the rolling deck when its centre is stationary',()=>{
  const ctx=setup();
  ctx.activeCourse.id='cruise';
  let slope=.078;
  ctx.groundAt=x=>.82+x*slope;
  const shoe=new THREE.Object3D();
  shoe.position.y=.885;
  ctx.scene.add(shoe);
  ctx.Look.contact.add(shoe,.16,'foot',{rest:.065});
  const m=new THREE.Matrix4();
  for (slope of [.078, -.064, 0]) {
    ctx.Look.update();
    ctx.Look.contactMesh.getMatrixAt(0,m);
    const p=V3(.4,0,0).applyMatrix4(m);
    assert.ok(Math.abs(p.y-(.835+p.x*slope))<1e-5);
  }
});
