import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { seededRandom } from '../../src/modules/seeded-random.mjs';

const file = name => readFileSync(new URL('../../src/'+name,import.meta.url),'utf8');
const V3 = (...a)=>new THREE.Vector3(...a), clamp=THREE.MathUtils.clamp;
function section(name,start,end) {
  const s=file(name), a=s.indexOf(start), b=s.indexOf(end,a);
  assert.ok(a>=0 && b>a);
  return s.slice(a,b);
}

test('a fully folded joint recovers without a singularity or net angular kick',()=>{
  const solve=runInNewContext(section('40-physics.js','const _a = V3()','const _cq =')+'applyJointLimits',{THREE,V3});
  const makeBody = (rotation,v) => ({ rotation:()=>rotation, angvel:()=>v, setAngvel:w=>v.copy(w) });
  for (const axis of [V3(0,1,0),V3(1,0,0),V3(0,0,1)]) {
    const other = Math.abs(axis.x)>.9 ? V3(0,1,0):V3(1,0,0);
    const p=makeBody(new THREE.Quaternion(),V3()), c=makeBody(new THREE.Quaternion().setFromAxisAngle(other,Math.PI),V3());
    const joint = {p,c, childAxis:axis, coneAxis:axis, swing:.78, twist:Math.PI, kc:.8, kp:.2};
    solve(0,2.6,[joint]);
    assert.equal(c.angvel().length(),0);
    solve(1/120,2.6,[joint]);
    const speed=c.angvel().length();
    assert.ok(speed>0 && speed<65);
    assert.ok(Math.abs(c.angvel().dot(axis))<1e-8);
    assert.ok(p.angvel().clone().multiplyScalar(4).add(c.angvel()).length()<1e-8);
    const after = axis.clone().applyQuaternion(c.rotation()).applyAxisAngle(c.angvel().clone().normalize(),speed/120);
    assert.ok(after.angleTo(axis) < Math.PI-.01);
  }
});

test('the camera pulse favours the strongest contact and settles on its clock',()=>{
  const settings={motion:false};
  const pulse=runInNewContext(section('59h-camera.js','const cameraPulse =','function updateCamera(')+'cameraPulse',{THREE,V3,settings});
  const run=extra=>{
    pulse.reset();
    pulse.push(V3(0,0,-1),15,false);
    if(extra)pulse.push(V3(1,0,0),6,false);
    return Array.from({length:40},()=>{ const p=V3();pulse.step(p,1/60,false,false);return p.toArray(); });
  };
  const first=run(false);
  assert.ok(first[0][2]<-.01);
  assert.deepEqual(first,run(true));
  assert.deepEqual(first.at(-1),[0,0,0]);
  settings.motion=true;
  assert.ok(run(false).flat().every(x=>x===0));
});

test('rotated bay glass marks the struck face, clips branches and isolates its shard stream',()=>{
  const code=section('25a-glass.js','  function surfacePoint','  function drawCracks')+
    section('25a-glass.js','  function seedSpray','  function sound(big)')+'\n({surfacePoint,crack,seedSpray})';
  const rand=()=>{throw new Error('simulation RNG used for glass')};
  const ctx={THREE, V3, clamp, rand, seededRandom, _v:V3(),_p:V3(),sprays:[],groundAt:()=>0,G:{simT:1.5}};
  const glass=runInNewContext(code,ctx);
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,.75,-.38,'YXZ'));
  const ax=V3(1,0,0).applyQuaternion(q),ay=V3(0,1,0).applyQuaternion(q),az=V3(0,0,1).applyQuaternion(q);
  const p={key:'skylight',w:2,h:1.8,c:V3(1,4,3),thick:.03,ax,ay,az};
  const input=p.c.clone().addScaledVector(ax,.66).addScaledVector(ay,.18).addScaledVector(az,.4);
  const v=ax.clone().multiplyScalar(5).addScaledVector(az,-7),hit=glass.surfacePoint(p,input);
  assert.ok(Math.abs(hit.clone().sub(p.c).dot(az)-.019)<1e-5);
  const other=glass.surfacePoint(p,p.c.clone().addScaledVector(az,-.5).addScaledVector(ax,-1.14));
  assert.ok(Math.abs(other.clone().sub(p.c).dot(ax)+1)<1e-5);
  assert.ok(other.clone().sub(p.c).dot(az)<0);
  glass.crack(p,hit,v);
  const lines=p.crack.lines;
  assert.ok(lines.length>=9*6 && lines.length<=54*6);
  assert.ok(V3().fromArray(lines).distanceTo(hit)<1e-5);
  for(let i=0;i<lines.length;i+=3) {
    const d=V3().fromArray(lines,i).sub(p.c);
    assert.ok(Math.abs(d.dot(ax))<=1.0001 && Math.abs(d.dot(ay))<=.9001);
    assert.ok(Math.abs(d.dot(az)-.019)<1e-5);
  }
  const a=glass.seedSpray(p,75,v,hit),b=glass.seedSpray(p,75,v,hit);
  assert.deepEqual(a,b);
  assert.ok(a.filter(s=>s.s.distanceTo(hit)<.65).length>37);
  assert.ok(a.every(s=>Number.isFinite(s.v.length()+s.tl)&&s.tl>0));
  const reverse={...p,crack:null};
  glass.crack(reverse,hit,v.clone().addScaledVector(ax,-10));
  assert.notDeepEqual(lines,reverse.crack.lines);
});
