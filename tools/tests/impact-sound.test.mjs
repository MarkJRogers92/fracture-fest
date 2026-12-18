import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname=path.dirname(fileURLToPath(import.meta.url));

function harness() {
  let now = 0;
  const made = [];
  function param(value=0) { return { value, setValueAtTime(v){this.value=v}, linearRampToValueAtTime(v){this.value=v}, exponentialRampToValueAtTime(v){this.value=v}, setTargetAtTime(v){this.value=v}, cancelScheduledValues(){} }; }
  function node(type) {
    return {type,gain:param(),frequency:param(440),Q:param(),pan:param(),connect(){},disconnect(){},start(){},stop(){},set buffer(v){this._buffer=v},onended:null};
  }
  const ctx={get currentTime(){return now},createGain(){const n=node('gain');made.push(n);return n},createOscillator(){const n=node('osc');made.push(n);return n},createBiquadFilter(){const n=node('filter');made.push(n);return n},createStereoPanner(){const n=node('pan');made.push(n);return n},createBufferSource(){const n=node('buffer');made.push(n);return n}};
  const AU={ctx,out:node('out'),noise:{},setVolume(){}};
  const state={AU, settings:{volume:50,reactions:'full'}, document:{hidden:false}, G:{cam:{yaw:0}}, camera:{position:{x:0,z:0}}, Music:{calls:[],duck(...a){this.calls.push(a)}}, setTimeout, clearTimeout, Math, console};
  const source=fs.readFileSync(path.join(__dirname,'../../src/50e-impact-sound.js'),'utf8')+'\nthis.sound=ImpactSound;';
  vm.runInNewContext(source,state);
  return {sound:state.sound,AU,state,made,advance(s){now=s}};
}
test('hit sounds are spatial, material-specific and briefly duck music on severe hits',()=>{
 const h=harness(), pos={x:6,y:1,z:4};
 assert.equal(h.sound.hit({kind:'metal',speed:12,tier:4,position:pos,direction:{x:1,y:0,z:0}}),true);
 assert.equal(h.state.Music.calls.length,1);
 assert.deepEqual([...h.state.Music.calls[0]],[.54,.34]);
 assert.ok(h.made.some(n=>n.type==='pan'&&n.pan.value>0));
 assert.equal(h.sound.hit({kind:'metal',speed:12,tier:4,position:pos}),false,'rapid repeat hits are bounded');
 h.advance(.2);
 assert.equal(h.sound.hit({kind:'masonry',speed:8,tier:1,position:{x:-8,y:0,z:2}}),true);
 assert.ok(h.made.some(n=>n.type==='sine'&&n.frequency.value===53.36));
});
test('preimpact bed follows motion and stop tears it down',()=>{
 const h=harness();
 h.sound.update(1/60,'rolling',12,'wheelchair',.6,.2);
 assert.ok(h.made.some(n=>n.type==='sawtooth'));
 h.sound.stop();
 h.advance(.2);
 h.sound.update(1/60,'aim',0,'cart',.1,.8);
 assert.ok(h.made.some(n=>n.type==='buffer'),'high-charge launch adds a quiet breath texture');
 const nodes=h.made.length;
 h.sound.update(1/60,'title',0,'cart',0,0);
 assert.equal(h.made.length,nodes,'return to title creates no new sources');
 assert.equal(h.sound.hit({kind:'metal',speed:10,tier:4}),true);
 h.state.settings.volume=0;
 h.advance(.2);
 assert.equal(h.sound.hit({kind:'metal',speed:10,tier:4}),false);
});
test('debris and late landings sound once and follow the simulation and replay clocks',()=>{
 const h=harness(), run={time:.6};
 const hit={kind:'bench',impulse:80,t:.4,position:{x:1,y:0,z:2},pieces:[{}],lastDelay:.3};
 assert.equal(h.sound.wreck({...hit,pieces:[]}),false);
 const log=[{...hit,partial:true},hit];
 h.sound.record(run,.4,log);
 assert.ok(h.made.some(n=>n.type==='sine'&&n.frequency.value===108.5));
 assert.equal(run.foley.length,1);
 h.advance(1.5); run.time=1.1;
 h.sound.record(run,.47,log);
 assert.equal(run.foley.length,1,'wall clock cannot fire a delayed landing');
 run.time=2.1; h.sound.record(run,.71,log);
 assert.equal(run.foley.length,2);
 assert.equal(run.foley.at(-1).tail,true);
 assert.equal(run.foley.at(-1).time,2.1);
 h.sound.record(run,.78,log);
 assert.equal(run.foley.length,2);
 h.sound.stop();
 assert.equal(h.sound.wreck({kind:'glass',impulse:60,spray:[{}]}),true);
});


test('charge breathing follows the rider reaction preference, independently of wheel sounds',()=>{
  const h=harness();
  for (const mode of ['off','light']) {
    h.state.settings.reactions=mode;
    h.sound.update(1/60,'aim',0,'cart',0,.8);
    assert.ok(!h.made.some(n=>n.type==='buffer'));
    assert.ok(h.made.some(n=>n.type==='sawtooth'));
  }
  h.state.settings.reactions='full';
  h.sound.update(1/60,'aim',0,'cart',0,.8);
  h.sound.update(1/60,'aim',0,'cart',0,.8);
  assert.equal(h.made.filter(n=>n.type==='buffer').length,1);
});

test('a severe hit cuts through a scrape while audio time is frozen, and replay can repeat it',()=>{
  const h=harness(), scrape={kind:'metal',speed:9,tier:1}, hard={kind:'masonry',speed:10,tier:4};
  assert.equal(h.sound.hit(scrape,1),true);
  assert.equal(h.sound.hit(hard,1.04),true);
  assert.equal(h.state.Music.calls.length,1);
  assert.equal(h.sound.hit(hard,1.07),false);
  assert.equal(h.sound.hit(hard,1.14),true);
  assert.equal(h.sound.hit(hard,null),true);
  assert.equal(h.sound.hit(hard,null),true);
});

test('simultaneous wreckage is mixed once on the recording clock with a bounded voice count',()=>{
  const h=harness(), run={time:.2};
  const events=['bench','bench','luggage','gate'].map(kind=>({kind,t:.2,pieces:[{}],lastDelay:.4}));
  const glass=[{kind:'glass',t:.2,spray:[{}]}];
  h.sound.record(run,.2,events,glass);
  assert.deepEqual([...run.foley.map(c=>c.event.kind)],['bench','luggage','gate']);
  assert.equal(h.made.filter(n=>n.type==='buffer').length,3);
  run.time=.42;
  h.sound.record(run,.35,events,glass);
  assert.equal(run.foley.length,3);
  run.time=.94;
  h.sound.record(run,.62,events,glass);
  assert.equal(run.foley.length,6);
  assert.equal(h.made.filter(n=>n.type==='buffer').length,6);
  h.state.settings.volume=0;
  const muted={time:1};
  h.sound.record(muted,.2,events,glass);
  assert.equal(muted.foley.length,3);
  assert.equal(h.made.filter(n=>n.type==='buffer').length,6);
});
test('surface material selects the pitch independently of the prop visual',()=>{
  const pitches = ['glass','wood','tile','cloth','paper','water','prop'].map(material=>{
    const h=harness();
    assert.equal(h.sound.hit({kind:'prop',material,speed:10,tier:1,position:{x:0,y:1,z:0}}),true);
    return h.made.find(n=>n.type==='sine').frequency.value;
  });
  assert.equal(new Set(pitches).size,pitches.length);
});
