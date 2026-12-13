import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../../src/59h-camera.js',import.meta.url),'utf8');
const {orbitStick, moveOrbit} = runInNewContext(source.slice(source.indexOf('function orbitStick('),
  source.indexOf('function liveOrbit('))+';({orbitStick,moveOrbit})', {
  camera:{position:{x:0,y:2,z:-5}},clamp:(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
});
const read=(x,y,dt=1/60,held=false,tap=false)=>orbitStick({axes:[.9,.3,x,y]},{11:held},i=>tap&&i===11,dt);

test('Right stick ignores missing axes, drift, stalled frames and held R3',()=>{
  for(const args of [[],[.12,.12],[0,-.18],[1,0,0],[Infinity,0],[1,1,.03,true]]) assert.equal(read(...args),null);
  assert.ok(read(.181,0).yaw<0);
  assert.ok(read(1,1,.03,true,true).center);
});
test('Orbit has a bounded diagonal, fine control near center and the same rate across frame times',()=>{
  for(const fps of [20,30,60,120,144]){
    const move=read(1,0,1/fps);
    assert.ok(Math.abs(move.yaw*fps+2.8)<1e-8);
    const diagonal=read(1,1,1/fps);
    assert.ok(Math.abs(Math.hypot(diagonal.yaw/2.8,diagonal.pitch/1.65)*fps-1)<1e-8);
  }
  assert.ok(Math.abs(read(.25,0).yaw)<Math.abs(read(1,0).yaw)*.06);
});
test('R3 uses the launch heading and tilt can reverse immediately at both limits',()=>{
  const owner={},chest={x:0,y:0,z:0};
  const turn=move=>moveOrbit(owner,move,.22,chest);
  for(let i=0;i<100;i++) turn(read(0,1));
  assert.equal(owner.manualView.pitch,1.24);
  turn(read(0,-1));assert.ok(owner.manualView.pitch<1.24);
  for(let i=0;i<100;i++) turn(read(0,-1));
  assert.equal(owner.manualView.pitch,.06);
  turn(read(0,1));assert.ok(owner.manualView.pitch>.06);
  turn(read(-1,0,.03,true,true));
  assert.ok(owner.manualView.follow);
  assert.equal(owner.manualView.yaw,Math.PI+.22);
  turn(read(1,0));assert.equal(owner.manualView.follow,false);
});
