import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { makeBoothDeck, voices as commentators } from '../../src/modules/booth.mjs';
import {wisecrack, injuryTopic, boneLines, partLines} from '../../src/modules/wisecracks.mjs';
import { banter, banterTopics, makeBanterDeck, banterKey } from '../../src/modules/banter.mjs';

import { riderLines, riderLaunches, riderQuote } from '../../src/modules/rider-lines.mjs';
const tripoRiders = JSON.parse(readFileSync(new URL('../../src/tripo-riders.json', import.meta.url)));
const clean = { injuries: [] };
const hit = { injuries: [{ key: 'skull' }, { part: 'pelvis' }], style: { rebounds: 1, poses: 2 }, fractures: 6 };

test('Every course has original, short, voiced-as-printed material', () => {
  const quotes = Object.values(banter).flat();
  assert.ok(quotes.length >= 220);
  assert.equal(new Set(quotes.map(q => q.text)).size, quotes.length);
  for (const { speaker, text } of quotes) {
    assert.ok(speaker && text.trim() === text && text.length <= 90, text);
  }
  for (const course of ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp', 'mall', 'airport', 'bowling', 'barn'])
    assert.ok(banter[course].length >= 12, course);
  assert.deepEqual(banterTopics(clean, 'garage', 'cart', { passed: true }), ['garage', 'cart', 'clean', 'passed']);
  assert.deepEqual(banterTopics(hit, 'mall', 'gurney', { passed: false }),
    ['mall', 'gurney', 'injury', 'missed', 'rebound', 'style', 'pileup', 'head', 'seat']);
});

test('All recorded reads and the explicit 1.80 pickup script match the printed lines', () => {
  const keys = Object.values(banter).flat().map(q => banterKey(q.text));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(banterKey('a'), 'e40c292c'); // FNV-1a 32-bit reference value
  const clips = readdirSync(new URL('../../assets/voice/', import.meta.url)).filter(f => f.endsWith('.mp3'));
  const newCast = Object.values(riderLines).flatMap(bank => Object.values(bank).flat()).map(banterKey);
  const script = JSON.parse(readFileSync(new URL('../audio/overdrive-lines.json', import.meta.url)));
  const pickups = ['barn','soda','overdrive','roll'].flatMap(topic => banter[topic].map(q => ({ key: banterKey(q.text), topic, ...q })));
  assert.deepEqual(script, pickups);
  const available = new Set(clips.map(f => f.slice(0, -4)));
  const yells = Object.values(riderLaunches).flat().filter(c=>c.yell).map(c=>c.key);
  assert.equal(new Set(yells).size, 24);
  const legacy = new Set(keys.filter(key => available.has(key)));
  assert.equal(legacy.size, 260, 'the original recorded jokes remain in the library');
  assert.ok(script.every(q => !available.has(q.key)), 'the 32 unrecorded pickups stay distinct from recorded jokes');
  assert.equal(new Set(newCast).size, 108, 'the six riders each have 18 unique lines');
  assert.ok(newCast.every(key => available.has(key)), 'every new rider line has a recording');
  assert.equal(available.size, 392, '260 original recordings, 108 cast lines and 24 launch reactions');
  assert.deepEqual([...new Set([...available,...script.map(q => q.key)])].sort(), [...keys,...newCast,...yells].sort());
  const choose = makeBanterDeck(() => .6);
  const backed = line => available.has(banterKey(line.text));
  for (let i = 0; i < 120; i++) {
    const q = choose({ ...clean, overdrive:true, barnVend:true }, 'barn', 'cart', null, i%2 ? null : backed);
    if (!(i%2)) assert.ok(backed(q));
  }
  for (const f of clips) {
    const bytes = readFileSync(new URL('../../assets/voice/' + f, import.meta.url));
    assert.ok(bytes.length > 4000 && bytes.length < 40000, f);
    assert.ok(bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 || bytes.subarray(0, 3).toString() === 'ID3', f);
  }
});

test('Identical retries exhaust the full eligible deck before any repeat', () => {
  for (const run of [clean, hit]) {
    const draw = makeBanterDeck(() => 0.63);
    const next = () => draw(run, 'airport', 'cart');
    const allowed = banterTopics(run, 'airport', 'cart').flatMap(key => banter[key]);
    const draws = Array.from({ length: allowed.length }, next);
    assert.deepEqual(new Set(draws), new Set(allowed));
    assert.ok(banter.airport.includes(draws[0]));
    const second = Array.from({ length: allowed.length }, next);
    assert.ok(!draws.slice(-8).includes(second[0]));
    assert.deepEqual(new Set(second), new Set(allowed));
    assert.ok(banter.mall.includes(draw(run, 'mall', 'cart')));
  }
});

function fixture(storage = new Map()) {
  const source = name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8');
  const timers = new Set(), spoken = [], voices = [], played = [], fetched = [];
  let note = null;
  const caption = {}, totals = { querySelector: () => note, append: n => { note = n; } };
  const synth = {
    getVoices: () => voices, speak: line => spoken.push(line), cancel() { this.cancelled = true; },
  };
  const ctx = {
    currentTime: 0, state: 'running',
    decodeAudioData: async () => ({ duration: 43.2 }),
    createGain: () => ({ gain: { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect(to) { this.to = to; } }),
    createBufferSource: () => ({ playbackRate: { setValueAtTime() {}, linearRampToValueAtTime() {} }, start(at,offset) { this.offset=offset; played.push(this); }, stop() { this.stopped = true; }, connect(to) { this.to = to; } }),
  };
  const globals = {
    settings: { volume: 40, banter: 'normal', captions: true }, AU: { ctx, dry: { bus: 'dry' } }, Vehicles: { current: { id: 'chair' } },
    activeCourse: { id: 'garage' }, G: { state: 'rolling' }, Replay: { active: false }, RUN: clean, isSafety: () => false,
    document: {
      getElementById: id => id.startsWith('vo-') ? null : caption, head: { append() {} }, addEventListener() {}, querySelector: () => totals,
      createTextNode: textContent => ({ nodeType: 3, textContent }),
      createElement: () => ({ append(...nodes) { this.nodes = nodes; } }),
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    window: { speechSynthesis: synth, addEventListener() {} },
    setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn),
    localStorage: {getItem: k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)},
    riderLines, riderLaunches, riderQuote, tripoRiders, wisecrack, makeBoothDeck, commentators, makeBanterDeck, banterKey, rand: () => 1, SHIPPED: { voice: [] },
    fetch: async url => { fetched.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
    loadSounds: visit => ['rider_v1', 'cast_reactions', 'vo_chair', 'vo_okay', 'pa_cart', 'fall','scream','oof','vo_head','vo_back','vo_arm','vo_leg','vo_ow','vo_meant','vo_breathe','vo_gurney','vo_wagon','crack2'].forEach(name => visit(name)),
  };
  const api = runInNewContext(source('50b-sfx.js') + '\n' +
    source('50c-banter.js').replace(/^import .*$/gm, '') + '\n({ SFX, Banter })', globals);
  const flush = () => { for (const fn of timers) { timers.delete(fn); fn(); } };
  return { ...globals, ...api, get RUN(){return globals.RUN}, set RUN(r){globals.RUN=r}, flush, caption, synth, voices, spoken, played, fetched, report() { note = null; api.Banter.showReport(); return note; } };
}

test('Repeated hard landings, KOs and every ride leave all eleven old spoken callouts retired', async () => {
  const { SFX, AU, caption, flush, Vehicles } = fixture();
  SFX.load(); await Promise.resolve();
  for (let i = 0; i < 100; i++) {
    AU.ctx.currentTime += 45;
    Vehicles.current.id = ['chair','cart','wagon','gurney','wheelchair'][i%5];
    SFX.reset(); SFX.fall(); SFX.land(10);
    SFX.fracture(['upperArmL','forearmR','shinL','thighR','head','chest','pelvis'][i%7],10,true,false);
    SFX.knockout(); SFX.settle({ ...clean, fractures: 0 }, false); flush();
    assert.equal(caption.textContent, '');
    assert.ok(!SFX.recent.some(name=>name.startsWith('vo_')));
  }
  assert.ok(SFX.recent.some(name=>name.startsWith('effort_')));
});

test('No browser voice fills in for a missing character recording in any setting', async () => {
  const f = fixture();
  f.G.state = 'report';
  f.voices.push({localService:true,lang:'en-GB'}, {localService:true,lang:'en-US'});
  for(const setting of ['extra','mixed','normal','reports','off']) {
    f.settings.banter = setting;
    for(let i=0;i<8;i++) {
      assert.equal(!!f.report(),setting!=='off');
      f.flush(); await tick();
    }
  }
  assert.deepEqual(f.spoken,[]);
  assert.deepEqual(f.played,[]);
});

test('All rider skins use only rider sources for every launch and nonverbal reaction', async()=>{
  const data = readFileSync(new URL('../../src/50b-sfx.js',import.meta.url),'utf8');
  const {launchCalls,efforts}=runInNewContext(data.slice(data.indexOf('const efforts ='),data.indexOf('let callGap ='))+';({launchCalls,efforts})');
  const rider=new Map(Object.values(banter).flat().filter(q=>q.speaker==='Rider').map(q=>[banterKey(q.text),q.text]));
  assert.equal(launchCalls.length,16);
  assert.equal(Object.keys(efforts).length,14);
  for(const [k,a,b,role,line] of launchCalls) {
    assert.equal(role,'Rider');
    assert.ok(rider.get(k)?.includes(line),line);
    assert.ok(recordings.includes(k) && b-a<=1.6);
  }
  for(const [k,a,b,span] of Object.values(efforts))
    assert.ok(rider.has(k) && recordings.includes(k) && b>a && span<.6);
  const storage=new Map([['ff-launch-v1',JSON.stringify(['00b68031','8487ebcc','093d2d1f'])]]);
  for(const skin of ['classic','meshy','patient']) {
    const f=fixture(storage);
    Object.assign(f.settings,{rider:skin,reactions:'full'});
    f.SFX.load(); await Promise.resolve();
    for(let i=0;i<75;i++){
      f.SFX.reset(); f.AU.ctx.currentTime+=6; f.SFX.takeoff(.82);
      f.AU.ctx.currentTime+=2; f.SFX.fall();
      f.AU.ctx.currentTime+=1; f.SFX.descend(1,-10);
      f.SFX.land(8); f.SFX.rebound();
      f.AU.ctx.currentTime+=1; f.SFX.fracture('shin',9,true,true);
      for(const [event,id,key] of f.SFX.reactions){
        if(key==='Rider') assert.ok(rider.has(id) && event==='launch');
        else assert.ok(rider.has(key) && key===efforts[id][0]);
      }
      assert.ok(f.SFX.recent.filter(id=>id.startsWith('effort_')).every(id=>id==='effort_rider_v1'));
    }
    assert.ok(JSON.parse(storage.get('ff-launch-v1')).every(k=>rider.has(k)));
  }
});

test('Shaggy launch calls follow the source phrase and the actual audio playback rate', async()=>{
  const f=fixture();
  Object.assign(f.settings,{rider:'meshy',reactions:'full'});
  f.SFX.load(); await Promise.resolve();
  const data=readFileSync(new URL('../../src/50b-sfx.js',import.meta.url),'utf8');
  const calls=JSON.parse(data.split('const launchCalls = ')[1].split('];')[0]+']');
  const cues=JSON.parse(readFileSync(new URL('../../src/rider-cues.json',import.meta.url)));
  const seen=new Set();
  for(let i=0;i<calls.length*4 && seen.size<calls.length;i++){
    f.SFX.reset(); f.AU.ctx.currentTime+=3; f.SFX.takeoff(.8);
    const clip=f.SFX.speaking;
    if(!clip)continue; // An effort between spoken lines.
    const src=f.played.at(-1), [key,start,end]=calls[Math.round(src.offset/1.6)];
    assert.equal(clip.key,key);
    assert.equal(clip.cueOffset,start);
    assert.equal(clip.rate,src.playbackRate.value);
    assert.ok(Math.abs(clip.length*clip.rate-(end-start))<.001);
    assert.ok(cues[key].at(-1)/1000>=end-.02);
    seen.add(key);
    f.SFX.stopCall();
    assert.equal(f.SFX.speaking,null);
  }
  assert.equal(seen.size,calls.length);
});

test('Each new rider uses their own eight crash sounds with dialogue off', async()=>{
  const {SFX,settings,AU,played}=fixture();
  SFX.load();await Promise.resolve();
  settings.banter='off';
  for(const [row,rider] of ['zero','punk','crew','gram','pops','disco'].entries()){
    settings.rider=rider;
    settings.reactions='full';
    const slots=new Set();
    function check(kind,expected){
      const [event,slot,key]=SFX.reactions.at(-1);
      assert.equal(event,kind);
      assert.ok(expected.includes(slot));
      assert.equal(key,rider+'-'+slot);
      assert.equal(SFX.recent.at(-1),'effort_cast_reactions');
      assert.equal(played.at(-1).offset,(row*8+slot)*.9);
      assert.equal(played.at(-1).to.to,AU.dry);
      slots.add(slot);
    }
    for(let i=0;i<8;i++){
      SFX.reset(); AU.ctx.currentTime+=6;
      SFX.takeoff(.8);check('launch',[0,2,7]);
      AU.ctx.currentTime+=1;SFX.fall();check('bail',[5,6]);
      const bail=SFX.reactions.at(-1)[1];
      AU.ctx.currentTime+=1.25;SFX.descend(.9,-8);check('drop',[5,6]);
      assert.notEqual(SFX.reactions.at(-1)[1],bail);
      SFX.land(9);SFX.rebound();check('rebound',[7,0]);
      AU.ctx.currentTime+=1;SFX.fracture('shin',9,true,false);check('impact',[3,4]);
      AU.ctx.currentTime+=1;SFX.fracture('shin',9,true,false);check('bump',[0,1,2]);
    }
    assert.equal(slots.size,8);
    settings.reactions='light'; SFX.reset(); SFX.reactions.length=0;
    AU.ctx.currentTime+=6;
    SFX.takeoff(.8);SFX.fall();
    AU.ctx.currentTime+=1.25;SFX.descend(.9,-8);SFX.land(9);SFX.rebound();
    AU.ctx.currentTime+=1;SFX.fracture('shin',9,true,false);
    AU.ctx.currentTime+=1;SFX.fracture('shin',9,true,false);
    assert.deepEqual(Array.from(SFX.reactions,r=>r[0]),['bail','rebound','impact']);
    settings.reactions='off'; SFX.reset(); SFX.reactions.length=0;
    SFX.fall();SFX.rebound();SFX.fracture('shin',9,true,false);
    assert.equal(SFX.reactions.length,0);
  }
});

test('Recorded reads play on the dry bus, alternate on Regular, never fall back to device speech, and stop cleanly', async () => {
  const { settings, voices, spoken, played, fetched, report, G, flush, SHIPPED, Banter, AU } = fixture();
  const settle = () => new Promise(r => setTimeout(r, 0));
  const run = async () => { const n = report(); flush(); await settle(); flush(); await settle(); return n.nodes[2].textContent; };
  G.state = 'report';
  voices.push({ localService: true, lang: 'en-GB' });
  SHIPPED.voice = Object.values(banter).flat().map(q => banterKey(q.text));
  const lines = [];
  for (let i = 0; i < 4; i++) lines.push(await run());
  assert.deepEqual([...Banter.voiced], [banterKey(lines[0]), banterKey(lines[2])]);
  assert.deepEqual(fetched, [`voice/${banterKey(lines[0])}.mp3`, `voice/${banterKey(lines[2])}.mp3`]);
  assert.ok(played.every(src => src.to.to === AU.dry));
  settings.banter = 'extra';
  lines.push(await run(), await run());
  assert.deepEqual([...Banter.voiced.slice(2)], [banterKey(lines[4]), banterKey(lines[5])]);
  assert.equal(spoken.length, 0);
  // A retry before the decode finishes must not start the old line.
  report(); flush(); Banter.stop(); await settle(); await settle();
  assert.equal(Banter.voiced.length, 4);
  settings.volume = 0; await run(); settings.volume = 40;
  G.state = 'rolling'; await run(); G.state = 'report';
  assert.equal(Banter.voiced.length, 4);
  assert.equal(played.length, 4);
  await run(); Banter.stop();
  assert.equal(played.at(-1).stopped, true);
});

test('Special-event jokes follow the results and stay out of unrelated runs', () => {
  for (const [pinCount,topic] of [[10,'strike'],[9,'oneLeft'],[0,'gutter']]) {
    const r = { ...clean, pinCount, strike: pinCount===10 };
    assert.ok(banterTopics(r,'bowling','cart').includes(topic));
    assert.ok(!banterTopics(r,'plaza','cart').includes(topic));
  }
  const stunt={...clean, maxAir:1.8, smashChain:{best:3}};
  assert.deepEqual(banterTopics(stunt,'plaza','cart').slice(-2), ['domino','highFlyer']);
});

test('In-run reactions rotate across retries and wait for the fall, contact or rebound', async()=>{
  const {SFX,AU,settings,Vehicles,caption}=fixture();
  Vehicles.current.id='cart';
  SFX.load();await Promise.resolve();
  const last=k=>{
    const [type,cut,source]=SFX.reactions.at(-1);
    assert.equal(type,k);return source;
  };
  const prev={},heard={};
  const take=k=>{
    const source=last(k);
    assert.notEqual(source,prev[k]);prev[k]=source;
    (heard[k]??=new Set()).add(source);
  };
  for(let i=0;i<30;i++){
    SFX.reset(); AU.ctx.currentTime+=6;
    SFX.takeoff(.8);take('launch');
    AU.ctx.currentTime+=1;SFX.fall(i%2===0);take('bail');
    AU.ctx.currentTime+=1.6;
    SFX.descend(.2,-8);SFX.descend(.8,1);last('bail');
    SFX.descend(.9,-8);take('drop');
    SFX.land(7);AU.ctx.currentTime+=.4;
    SFX.descend(1,-8);last('drop');
    SFX.rebound();take('rebound');
    AU.ctx.currentTime+=1;
    SFX.fracture('shin',9,true,false);take('impact');
  }
  for(const set of Object.values(heard))assert.ok(set.size>=3);
  assert.equal(caption.textContent,'');
  SFX.reset();settings.reactions='light';
  SFX.takeoff(1);last('impact');SFX.fall();last('bail');
  SFX.reset();settings.reactions='off';
  SFX.reactions.length=SFX.recent.length=0;
  SFX.takeoff(.5);SFX.fall();SFX.descend(1,-5);SFX.rebound();SFX.fracture('arm',9,true,false);
  assert.equal(SFX.reactions.length,0);
  assert.ok(SFX.recent.includes('crack2'));
});

const recordings = readdirSync(new URL('../../assets/voice/', import.meta.url))
  .filter(file => file.endsWith('.mp3')).map(file=>file.slice(0,-4));
const tick = () => new Promise(r => setImmediate(r));

test('All chart bones, joints and bruises have unique lines, even shared foot keys', () => {
  const src = readFileSync(new URL('../../src/50-injury.js',import.meta.url),'utf8');
  const medical = runInNewContext(src.slice(src.indexOf('const PART_BONES'),src.indexOf('const COMPOUND_NAME')) +
    '({PART_BONES, PART_JOINT, PART_LABEL})');
  const seen = new Set(['concussion']);
  for (const [part, bones] of Object.entries(medical.PART_BONES)) {
    for(const {k,n} of bones){
      const topic = injuryTopic({key:k+'-R', label:'Right '+n});
      assert.ok(topic, n);
      seen.add(topic);
      const run = { injuries: [{key:k+'-L',label:'Left '+n,part:part+'L',tier:4}] };
      const used = new Set();
      for(let i=0;i<10;i++){
        const {text} = wisecrack(run, t=>used.has(t)?1:Infinity);
        assert.ok((i<5?boneLines[topic]:partLines[part]).includes(text),n);
        used.add(text);
      }
      assert.equal(used.size,10);
      assert.equal(wisecrack(run,()=>0),null);
    }
  }
  for(const {k} of Object.values(medical.PART_JOINT))seen.add(injuryTopic({key:k+'-R'}));
  assert.deepEqual(seen,new Set(Object.keys(boneLines)));
  assert.deepEqual(Object.keys(medical.PART_LABEL),Object.keys(partLines));
  assert.equal(injuryTopic({key:'foot-L',label:'Left Metatarsals'}),'midfoot');
  assert.equal(injuryTopic({key:'foot-R',label:'Right Talus'}),'talus');
  assert.equal(injuryTopic({key:'foot-L',label:'Left Calcaneus (heel)'}),'heel');
  const jokes = [...Object.values(boneLines), ...Object.values(partLines)].flat();
  assert.equal(new Set(jokes).size,195);
  assert.ok(jokes.every(t=>!recordings.includes(banterKey(t)) && t.length<=90));
});

test('A recorded landing carries into the report once, stops on retry and cannot leak after a late decode',async()=>{
  const f=fixture();
  f.SHIPPED.voice = recordings;
  f.G.state='settle';
  f.SFX.settle(f.RUN,false); await tick();
  const quote=f.caption.textContent;
  assert.ok(quote);
  assert.equal(f.Banter.landingActive(),true);
  assert.equal(f.Banter.voiced[0],banterKey(quote));
  assert.equal(f.SFX.announce(),null);
  f.G.state='report';
  assert.equal(f.report().nodes[2].textContent,quote);
  f.flush(); await tick();
  assert.equal(f.played.length,1);
  assert.equal(f.played[0].stopped,undefined);
  f.SFX.reset();assert.ok(f.played[0].stopped);
  const delayed=fixture();
  delayed.SHIPPED.voice=recordings;
  delayed.G.state='settle'; delayed.SFX.settle(delayed.RUN,false);
  delayed.SFX.reset(); await tick();
  assert.equal(delayed.played.length,0);
  delayed.SFX.settle(delayed.RUN,true); await tick();
  assert.equal(delayed.fetched.length,1);
});

test('Reloading on the same injury avoids recent lines and keeps Regular at half the reports',async()=>{
  const stored=new Map(), heard=[], seen=[];
  for(let round=0;round<6;round++){
    const f=fixture(stored);
    f.SHIPPED.voice=recordings;
    f.G.state='report';
    for(let i=0;i<6;i++){
      f.RUN={injuries:[{part:'forearmR',key:'wrist-R',tier:4}]};
      const quote=f.report().nodes[2].textContent;
      seen.push(quote);
      f.flush(); await tick();
      if(i%2===0) assert.equal(f.Banter.voiced.at(-1),banterKey(quote));
    }
    assert.equal(f.Banter.voiced.length,3);
    heard.push(...f.Banter.voiced);
  }
  assert.equal(new Set(heard).size,18);
  assert.equal(new Set(seen).size,36);
  assert.equal(seen.filter(t=>boneLines.wrist.includes(t)).length,5);
});

test('More written injury jokes keeps the matching line in print and skips synthetic reads',async()=>{
  const f=fixture();
  f.settings.banter='mixed';f.G.state='report';f.SHIPPED.voice=recordings;
  f.RUN={injuries:[{part:'shinL',key:'tibia-L',tier:3}]};
  f.voices.push({localService:false,lang:'en-US'},{localService:true,lang:'en-US'});
  const notes=[];
  for(let i=0;i<4;i++){
    notes.push(f.report().nodes[2].textContent);f.flush();await tick();
  }
  assert.equal(f.Banter.voiced.length,1);
  assert.equal(f.spoken.length,0);
  assert.ok(boneLines.tibia.includes(notes[2]));

  f.settings.volume=0;f.SFX.banterChanged();f.report();f.flush();await tick();
  assert.equal(f.spoken.length,0);assert.equal(f.Banter.voiced.length,1);
});

test('A quick report reuses the landing request and a silent setting cancels pending playback',async()=>{
  for(const mute of [false,true]){
    const f=fixture();
    f.SHIPPED.voice=recordings;
    f.G.state='settle';f.SFX.settle(f.RUN,false);
    f.G.state='report';const printed=f.report().nodes[2].textContent;
    if(mute){f.settings.banter='reports';f.SFX.banterChanged();}
    f.flush();await tick();
    assert.deepEqual(f.fetched,['voice/'+banterKey(printed)+'.mp3']);
    assert.equal(f.played.length,mute?0:1);
    assert.equal(f.caption.textContent,'');
  }
});

test('Recording script matches the full set of new lines without collisions',()=>{
  const rows=JSON.parse(readFileSync(new URL('../audio/rider-lines.json',import.meta.url)));
  const expected=[];
  for(const [type,groups] of Object.entries({bone:boneLines,region:partLines}))
    for(const [name,lines] of Object.entries(groups))
      for(const text of lines)expected.push({key:banterKey(text),topic:type+'.'+name,speaker:'Rider',text});
  assert.deepEqual(rows,expected);
  const keys=rows.map(q=>q.key).concat(Object.values(banter).flat().map(q=>banterKey(q.text)));
  assert.equal(new Set(keys).size,keys.length);
});

test('Launch clips exhaust the rider pool across reloads and respect voice, caption and reaction controls', async () => {
  const storage = new Map(), keys = new Set();
  async function launch(settings = {}) {
    const f = fixture(storage);
    Object.assign(f.settings, { reactions: 'full' }, settings);
    f.SFX.load();
    await Promise.resolve();
    f.SFX.takeoff(.82);
    return f;
  }
  for (let i=0; i<16; i++) {
    const f = await launch();
    const key = JSON.parse(storage.get('ff-launch-v1')).at(-1);
    assert.ok(f.caption.textContent);
    assert.equal(f.SFX.reactions.at(-1)[1], key);
    keys.add(key);
    f.SFX.reset();
    assert.equal(f.caption.textContent, '');
  }
  assert.equal(keys.size, 16);
  const saved = storage.get('ff-launch-v1');
  for (const setting of [{banter:'reports'}, {banter:'off'}, {volume:0}, {reactions:'light'}, {reactions:'off'}]) {
    const f = await launch(setting);
    assert.ok(!f.caption.textContent);
    assert.equal(storage.get('ff-launch-v1'), saved);
  }
  const f = await launch({captions:false});
  assert.ok(!f.caption.textContent);
  assert.equal(JSON.parse(storage.get('ff-launch-v1')).length, 1);
  assert.notEqual(JSON.parse(storage.get('ff-launch-v1'))[0], JSON.parse(saved).at(-1));
});

test('Six new riders have independent launch, ride and incident dialogue', () => {
  assert.deepEqual(Object.keys(riderLines).sort(), Object.keys(tripoRiders).sort());
  const keys = new Set(Object.values(banter).flat().map(q => banterKey(q.text)));
  for (const [id, bank] of Object.entries(riderLines)) {
    const lines = Object.values(bank).flat();
    assert.equal(lines.length, 18);
    for (const text of lines) {
      assert.ok(text.trim() === text && text.length <= 90);
      assert.ok(!keys.has(banterKey(text)), text);
      keys.add(banterKey(text));
    }
    const fresh = () => Infinity;
    for (const ride of ['cart','chair','wagon','gurney','wheelchair'])
      assert.equal(riderQuote(id,ride,clean,fresh),bank[ride]);
    assert.equal(riderQuote(id,'cart',hit,fresh),bank.pileup);
    assert.equal(riderQuote(id,'cart',{...clean,maxAir:2},fresh),bank.highFlyer);
    const seen = new Set();
    for(let i=0;i<5;i++) seen.add(riderQuote(id,'chair',clean,t=>seen.has(t)?1:Infinity));
    assert.deepEqual(seen,new Set([bank.chair,...bank.clean,...bank.any]));
    assert.equal(riderQuote(id,'cart',clean,fresh,()=>false), null);
  }
  for(const id of ['classic','meshy','patient']) assert.equal(riderQuote(id,'chair',clean,()=>Infinity),null);
});

test('Cast captions, old recordings, reports only and silence coexist for all six riders', async () => {
  for (const [id, bank] of Object.entries(riderLines)) {
    const f = fixture();
    Object.assign(f.settings, {rider:id,reactions:'full'});
    const ownKeys = new Set([...Object.values(bank).flat().map(banterKey),...riderLaunches[id].map(c=>c.key)]);
    f.SHIPPED.voice = recordings.filter(key=>!ownKeys.has(key));
    f.SFX.load(); await tick();
    f.SFX.takeoff(.8);
    assert.equal(f.caption.textContent,bank.launch[0]);
    assert.equal(f.played.length,0);
    f.SFX.endLines();
    f.G.state='report';
    const old = f.report().nodes[2].textContent;
    f.flush(); await tick();
    assert.equal(f.Banter.voiced.at(-1),banterKey(old));
    const note = f.report();
    assert.equal(note.nodes[0].textContent,tripoRiders[id].name);
    assert.equal(note.nodes[2].textContent,bank.chair);
    f.settings.banter='reports';
    f.report();
    assert.equal(f.report().nodes[0].textContent,tripoRiders[id].name);
    f.settings.banter='off';
    assert.equal(f.report(),null);
    assert.deepEqual(f.spoken,[]);
  }
});

test('A matching rider clip follows its own speaker into the report', async () => {
  const f=fixture();
  f.settings.rider='crew';
  f.G.state='settle';
  const text=riderLines.crew.any[0];
  f.SHIPPED.voice=[banterKey(text),banterKey(riderLines.zero.chair)];
  f.SFX.settle(f.RUN,false); await tick();
  assert.equal(f.caption.textContent,text);
  f.G.state='report';
  const note=f.report();
  assert.equal(note.nodes[0].textContent,tripoRiders.crew.name);
  assert.equal(note.nodes[2].textContent,text);
  assert.equal(f.played.length,1);
});

test('Named riders alternate with supporting voices and never borrow the original rider’s audio', async () => {
  const legacy = new Set(Object.values(banter).flat().filter(q=>q.speaker==='Rider').map(q=>banterKey(q.text)));
  for (const mode of ['normal','extra']) {
    const f=fixture();
    Object.assign(f.settings,{rider:'punk',banter:mode});
    f.G.state='report';
    f.SHIPPED.voice=recordings;
    const first=f.report();
    assert.equal(first.nodes[0].textContent,'Riot Ruby');
    f.flush(); await tick();
    assert.equal(f.Banter.voiced[0],banterKey(first.nodes[2].textContent));
    if(mode==='normal') f.report();
    const other=f.report();
    assert.ok(!['Riot Ruby','Rider'].includes(other.nodes[0].textContent));
    f.flush(); await tick();
    assert.equal(f.Banter.voiced[1],banterKey(other.nodes[2].textContent));
    for(let i=0;i<30;i++){f.report();f.flush();await tick();}
    assert.ok(f.Banter.voiced.every(key=>!legacy.has(key)));
    f.SHIPPED.voice=[...legacy];
    f.settings.banter='extra';
    f.Banter.stop();
    const count=f.played.length;
    for(let i=0;i<8;i++){f.report();f.flush();await tick();}
    assert.equal(f.played.length,count);
  }
});

test('Every named rider cycles four personal yells and three phrases with one clip per launch', async () => {
  for (const [id, calls] of Object.entries(riderLaunches)) {
    const f=fixture();
    Object.assign(f.settings,{rider:id,reactions:'full'});
    f.SHIPPED.voice=recordings;
    f.SFX.load();await tick();
    assert.equal(calls.filter(c=>c.yell).length,4);
    assert.equal(f.fetched.length,7);
    for(const [i,call] of [...calls,calls[0]].entries()){
      f.SFX.reset();f.AU.ctx.currentTime+=4;f.SFX.takeoff(.8);
      assert.equal(f.caption.textContent,call.text);
      assert.equal(f.played.length,i+1);
      assert.equal(f.SFX.reactions.at(-1)[1],call.key);
      assert.equal(f.SFX.reactions.at(-1)[2],tripoRiders[id].name);
    }
    f.SFX.reset();f.settings.reactions='off';f.SFX.takeoff(.8);
    assert.equal(f.played.length,8);
    assert.equal(f.caption.textContent,'');
  }
});
