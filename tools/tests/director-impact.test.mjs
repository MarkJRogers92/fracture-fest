import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Vector3 {
  constructor(x=0,y=0,z=0) { Object.assign(this,{x,y,z,isVector3:true}); }
}

const source = fs.readFileSync(new URL('../../src/57a-director.js', import.meta.url), 'utf8');
const smoothstep = (x, a, b) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };
const context = { THREE: { MathUtils: { smoothstep } }, settings: { motion:false }, ORDER: [],
  fmt: String, V3: (x=0,y=0,z=0) => new Vector3(x,y,z), crashLens: (_poses, shot) => { shot.eye = new Vector3(); return shot.eye; },
  lerp: (a,b,t) => a+(b-a)*t };
vm.createContext(context);
vm.runInContext(source.slice(0, source.indexOf('// Plan each tripod')), context);

function fixture(wreckage=[]) {
  const frames = Array.from({length:181},(_,i)=>({time:i/30,sim:i/30,attached:i<30,settling:i>145,
    transforms:Array(7*12).fill(0), visibleProps:[]}));
  const moments=[
    {time:1,id:'release',label:'Bail'}, {time:2,id:'apex',label:'Apex'},
    {time:4,id:'hit',label:'Hit'}
  ];
  return {frames,moments,highlight:4,end:6,course:'mall',peak:{time:4,surface:'Tile'},
    impacts:[{time:4,speed:12,surface:'Tile'}],wreckage};
}

test('cinematic edit includes a run-up, side takeoff and recorded aftermath',()=>{
  const reel=context.makeCrashReel(fixture());
  const shots=reel.moments;
  assert.deepEqual(Array.from(shots,s=>s.framing),['side',undefined,undefined,'wide']);
  assert.deepEqual(Array.from(shots,s=>s.id),['release','apex','hit','aftermath']);
  assert.equal(reel.frames[0].shot.framing, 'track');
  assert.ok(reel.end > 0 && reel.frames.length > 2);
  assert.ok(reel.frames.every((f,i,a)=>!i || f.time>=a[i-1].time));
});

test('wreckage insert requires and frames real recorded breakaway pieces',()=>{
  const partial=context.makeCrashReel(fixture([{t:3,partial:true,mesh:{},position:new Vector3(2,1,3),pieces:[{from:new Vector3(2,1,3)}]}]));
  const broken=context.makeCrashReel(fixture([{t:3,mesh:{},position:{x:2,y:1,z:3}, pieces:[{from:new Vector3(1,0,2)},{from:new Vector3(3,2,4)}]}]));
  assert.ok(!partial.moments.some(s=>s.id==='wreck'));
  const insert=broken.moments.find(s=>s.id==='wreck');
  assert.ok(insert);
  assert.equal(insert.breakTime,3);
  assert.deepEqual([insert.position.x,insert.position.y,insert.position.z],[2,1,3]);
});

test('reduced motion keeps one steady shot without adding cinematic cuts',()=>{
  context.settings.motion=true;
  const reel=context.makeCrashReel(fixture([{t:3,pieces:[{from:new Vector3(1,1,1)}]}]));
  assert.equal(reel.moments.length,1);
  assert.equal(reel.moments[0].kind,'Steady');
  assert.ok(reel.moments[0].time >= 0);
  context.settings.motion=false;
});

test('takeoff near the first hit never swallows the impact or plays skipped debris sounds', () => {
  const run = fixture();
  run.foley = [{time:.35}, {time:2.76}, {time:4.05}];
  const original = run.moments[0].time;
  run.moments[0].time = 3.92;
  const reel = context.makeCrashReel(run);
  assert.ok(reel.moments.some(s => s.id === 'hit'));
  assert.ok(reel.moments.length <= 4);
  assert.ok(reel.foley.every(c => c.originalTime !== .35));
  assert.ok(reel.foley.some(c => c.originalTime === 4.05));
  assert.equal(run.foley[0].time,.35);
  run.moments[0].time = original;
});

test('glass inserts use the actual pane strike and keep simultaneous sounds on the edit clock', () => {
  const pane = { t: 3, kind:'glass', position:{x:-2,y:1.6,z:5}, spray:[{},{}], impulse:62 };
  for (const course of ['mall','airport']) {
    const run = fixture();
    run.course=course;
    if (course==='mall') run.mall={sprays:[pane]};
    else run.airport=[pane];
    run.foley=[{time:3,event:pane}, {time:3,tail:true,event:{kind:'carton'}}];
    const reel=context.makeCrashReel(run);
    const shot=reel.moments.find(s=>s.id==='wreck');
    assert.equal(shot.position,pane.position);
    assert.equal(reel.foley.length,2);
    assert.equal(reel.foley[0].time,reel.foley[1].time);
    assert.equal(reel.foley[1].tail,true);
  }
});

test('a large number of fine shards does not eclipse a harder prop impact', () => {
  const run=fixture([{t:2.7,kind:'table',position:{x:1,y:1,z:1},pieces:[{},{}],impulse:95}]);
  run.mall={sprays:[{t:3,position:{x:-2,y:1.6,z:5},spray:Array(260).fill({}),impulse:32}]};
  assert.equal(context.makeCrashReel(run).moments.find(s=>s.id==='wreck').breakTime,2.7);
});

test('the impact ramp slows moving X-ray footage and preserves frozen hit-stop',()=>{
  const run=fixture();
  for(const f of run.frames) f.sim=Math.min(f.time,4)*.16+Math.max(0,f.time-4.1)*.16;
  const cut=context.makeCrashReel(run);
  const at=t=>cut.frames.find(f=>Math.abs(f.originalTime-t)<1e-6).time;
  assert.ok(at(4)-at(3.9)>.25,'moving frames should be in slow motion');
  assert.ok(Math.abs(at(4.1)-at(4)-.1)<1e-6,'do not lengthen hit-stop');
});
