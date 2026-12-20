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

function fixture({ fracture = null, wreckage = [], sim = i => i/30 } = {}) {
  const frames = Array.from({length:181},(_,i)=>({time:i/30,sim:sim(i),attached:i<30,settling:i>145,
    transforms:Array(7*12).fill(0), visibleProps:[]}));
  const moments=[
    {time:1,id:'release',label:'Bail'}, {time:2,id:'apex',label:'Apex'},
    {time:4,id:'hit',label:'Hit'}
  ];
  return {frames,moments,highlight:4,end:6,course:'mall',peak:{time:4,surface:'Tile'},
    impacts:[{time:4,speed:12,surface:'Tile'}],wreckage,fracture};
}

const injury = { tier:3, label:'Broken wrist', detail:'Left radius', pts:400 };
const spaced = shots => shots.every((s,i,a)=>!i || s.at - a[i-1].at >= .8);

test('a separate fracture gets its own shot at the recorded time', () => {
  const reel = context.makeCrashReel(fixture({ fracture:{ time:3, injury } }));
  const shot = reel.moments.find(s => s.id === 'fracture');
  assert.ok(shot);
  assert.equal(shot.at, 3);
  assert.equal(shot.kind, 'Fracture');
  assert.match(shot.detail, /Broken wrist/);
  assert.ok(reel.moments.some(s => s.id === 'hit'));
  assert.ok(reel.moments.length <= 4);
  assert.ok(spaced(reel.moments));
  assert.ok(reel.frames.every((f,i,a)=>!i || f.time>=a[i-1].time));
});

test('a fracture at the big hit merges into that shot', () => {
  const reel = context.makeCrashReel(fixture({ fracture:{ time:4.1, injury } }));
  assert.ok(!reel.moments.some(s => s.id === 'fracture'));
  const hit = reel.moments.find(s => s.id === 'hit');
  assert.equal(hit.injury, injury);
  assert.equal(hit.kind, 'Fracture');
  assert.match(hit.description, /Broken wrist/);
  assert.ok(spaced(reel.moments));
});

test('no fracture leaves the existing edit unchanged', () => {
  const ids = run => Array.from(context.makeCrashReel(run).moments, s => s.id);
  const plain = fixture();
  delete plain.fracture;
  assert.deepEqual(ids(fixture()), ids(plain));
  assert.deepEqual(ids(plain), ['release','apex','hit','aftermath']);
});

test('breakaway insert converts simulation time to the recorded clock', () => {
  // Slow motion after two seconds: simulation advances at half speed.
  const sim = i => i < 60 ? i/30 : 2 + (i-60)/60;
  const run = fixture({ sim, wreckage:[{ t:2, kind:'table', impulse:80, position:{x:1,y:1,z:1}, pieces:[{},{}] }] });
  const reel = context.makeCrashReel(run);
  const insert = reel.moments.find(s => s.id === 'wreck');
  assert.ok(insert);
  assert.equal(insert.breakTime, 2);
  const frame = run.frames.find(f => f.time === insert.at);
  assert.ok(frame.sim >= 2.12 && frame.sim <= 2.82);
  assert.equal(insert.detail, 'Table breaks');
  assert.ok(spaced(reel.moments));
});

test('the biggest break wins and the reel holds no duplicated shots', () => {
  const reel = context.makeCrashReel(fixture({ fracture:{ time:4, injury }, wreckage:[
    { t:2.6, kind:'shelf', impulse:20, position:{x:0,y:1,z:0}, pieces:[{}] },
    { t:2.7, kind:'table', impulse:95, position:{x:1,y:1,z:1}, pieces:[{},{},{}] },
    { t:2.8, kind:'glass', partial:true, impulse:200, position:{x:2,y:1,z:2}, pieces:[{}] }
  ] }));
  assert.equal(reel.moments.filter(s => s.id === 'wreck').length, 1);
  assert.equal(reel.moments.find(s => s.id === 'wreck').breakTime, 2.7);
  assert.ok(!reel.moments.some(s => s.id === 'fracture'));
  assert.ok(reel.moments.length <= 4);
  assert.ok(spaced(reel.moments));
});

test('reduced motion ignores fractures and keeps one steady shot', () => {
  context.settings.motion = true;
  try {
    const reel = context.makeCrashReel(fixture({ fracture:{ time:3, injury } }));
    assert.equal(reel.moments.length, 1);
    assert.equal(reel.moments[0].kind, 'Steady');
  } finally { context.settings.motion = false; }
});

test('the edit is deterministic for seeking', () => {
  const make = () => context.makeCrashReel(fixture({ fracture:{ time:3, injury },
    wreckage:[{ t:5, kind:'crate', impulse:40, position:{x:0,y:0,z:0}, pieces:[{}] }] }));
  const a = make(), b = make();
  assert.deepEqual(Array.from(a.moments, s => [s.id, s.at, s.time]), Array.from(b.moments, s => [s.id, s.at, s.time]));
  assert.deepEqual(Array.from(a.frames, f => f.time), Array.from(b.frames, f => f.time));
  assert.equal(a.end, b.end);
});

test('a merged fracture survives trimming even next to a later-selected cut',()=>{
  const run=fixture({fracture:{time:3.2333333333333334,injury}});
  run.moments.find(m=>m.id==='release').time=3.1;
  const reel=context.makeCrashReel(run);
  const at=reel.frames.find(f=>f.originalTime===run.fracture.time);
  assert.equal(at.shot.injury,injury);
  assert.equal(at.shot.detail,injury.label);
  assert.equal(reel.frames.filter(f=>f.originalTime===run.fracture.time).length,1);
});

test('a shared finisher and fracture both appear on the TV card',()=>{
  const run=fixture({fracture:{time:3.1,injury}});
  run.finale={name:'Self Checkout',time:3};
  const shot=context.makeCrashReel(run).moments.find(s=>s.id==='finale');
  assert.match(shot.detail,/Self Checkout/);
  assert.match(shot.detail,/Broken wrist/);
});

test('a recorded scan keeps its limb camera through the whole impact cut',()=>{
  const run=fixture({fracture:{time:4,injury}});
  run.frames[121].xray=true;
  const cut=context.makeCrashReel(run);
  assert.equal(cut.moments.find(m=>m.id==='hit').eye,undefined);
  assert.ok(cut.moments.find(m=>m.id==='release').eye);
});
