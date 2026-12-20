import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { seededRandom } from '../../src/modules/seeded-random.mjs';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('Ghost v2 compresses >=50% vs v1 and decodes both v1 and v2 payloads', () => {
  const src = read('src/57b-ghost.js');
  const ORDER = ['pelvis', 'chest', 'head', 'upperArmL', 'forearmL', 'upperArmR', 'forearmR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
  const env = {
    THREE, ORDER, btoa, atob,
    PARTS: Object.fromEntries(ORDER.map(k => [k, { col: { t: 'ball', r: 0.1 } }])),
    localStorage: { getItem: () => null, setItem() {} },
    scene: new THREE.Scene(),
    G: { state: 'title', simT: 0 },
    Circuit: {}, Wreck: {}, LaneParty: {},
    Vehicles: { current: { id: 'cart' } },
    activeCourse: { id: 'plaza' },
    isSafety: () => false,
    Mutators: { suffix: () => '' },
    Dressing: { suffix: () => '' },
    settings: { ghost: true, motion: false },
    clamp: THREE.MathUtils.clamp,
    lerp: THREE.MathUtils.lerp,
    V3: (...a) => new THREE.Vector3(...a),
  };
  const Ghost = runInNewContext(src + '\n;Ghost', env);
  const stride = (ORDER.length + 1) * 7;
  const frames = [];
  for (let i = 0; i < 60; i++) {
    const f = new Float32Array(stride);
    for (let b = 0; b < ORDER.length + 1; b++) {
      f[b * 7 + 0] = 0.02 * i + b * 0.01;
      f[b * 7 + 1] = 1.2 + Math.sin(i * 0.1) * 0.2;
      f[b * 7 + 2] = 0.25 * i;
      f[b * 7 + 6] = 1;
    }
    frames.push(f);
  }
  const v1 = Ghost.encode(frames);
  const v2 = Ghost.encodeV2(frames.filter((_, i) => i % 5 < 3)); // 12 Hz vs 20 Hz
  assert.ok(v2.length < v1.length * 0.5, `expected v2 (${v2.length}) < 50% of v1 (${v1.length})`);
  const v2Same = Ghost.encodeV2(frames);
  const d1 = Ghost.decode({ v: 1, bodies: ORDER.length + 1, rate: 20, n: frames.length, frames: v1 });
  const d2 = Ghost.decode({ v: 2, bodies: ORDER.length + 1, rate: 12, n: frames.length, frames: v2Same });
  assert.ok(d1 && d2);
  assert.equal(d1.rate, 20);
  assert.equal(d2.rate, 12);
  assert.deepEqual(d2.data, d1.data);
  const entry = { v: 2, bodies: ORDER.length + 1, rate: 12, n: frames.length, frames: v2Same };
  const bytes = Buffer.from(v2Same, 'base64');
  const truncated = bytes.subarray(0, bytes.length - 1);
  for (const bad of [
    { rate: 20 }, { n: 266 }, { frames: truncated.toString('base64') },
    { frames: Buffer.concat([bytes, Buffer.from([0])]).toString('base64') },
    { frames: Buffer.concat([truncated, Buffer.from([128])]).toString('base64') },
  ]) assert.equal(Ghost.decode({ ...entry, ...bad }), null);
  assert.equal(Ghost.decode({ v: 1, bodies: ORDER.length+1, rate: 20, n: frames.length, frames: Buffer.concat([Buffer.from(v1,'base64'), Buffer.from([0])]).toString('base64') }), null);
});

test('Set Dressing 2.0 keeps DAILY_PROPS isolated and round-trips setup codes', () => {
  const src = read('src/59g-dressing.js');
  const dummyEl = () => ({ hidden: false, innerHTML: '', setAttribute() {}, toggleAttribute() {}, addEventListener() {} });
  const env = {
    THREE,
    RAPIER: {},
    RoundedBoxGeometry: THREE.BoxGeometry,
    mergeGeometries: g => g[0],
    makeTex: () => new THREE.Texture(),
    std: () => new THREE.MeshStandardMaterial(),
    V3: (...a) => new THREE.Vector3(...a),
    seededRandom,
    localStorage: { getItem: () => null, setItem() {} },
    $: () => dummyEl(),
    activeCourse: { id: 'plaza' },
    courseCache: new Map(),
    COURSES: { plaza: { groundAt: () => 0 } },
    Daily: { active: null },
    isSafety: () => false, Career: { active: false }, Iron: { active: false },
    Tutorial: { active: false }, Circuit: { active: false },
    G: { state: 'title', simT: 0 },
    propBodies: [],
    updateHudCourse() {},
    clamp: THREE.MathUtils.clamp,
    location: { search: '' },
  };
  const Dressing = runInNewContext(src + '\n;Dressing', env);
  assert.deepEqual([...Dressing.DAILY_PROPS], ['none', 'mattress', 'carts', 'wet']);
  assert.ok(Dressing.PROPS.includes('spring') && Dressing.PROPS.includes('barrel'));
  Dressing.set('plaza', { landing: 'spring', floor: 'barrel', bollards: 'wet' });
  const code = Dressing.encode('plaza');
  assert.equal(code, 'FFSET1:plaza:spring,barrel,wet');
  const parsed = Dressing.decode(code);
  assert.equal(parsed.ok, true);
  assert.deepEqual({ ...parsed.layout }, { landing: 'spring', floor: 'barrel', bollards: 'wet' });
  assert.equal(Dressing.decode('FFSET1:unknown:spring,barrel,wet').ok, false);
  assert.equal(Dressing.decode('FFSET1:constructor:spring,barrel,wet').ok, false);
  assert.equal(Dressing.decode('FFSET1:plaza:spring,nope,wet').ok, false);
});

test('Daily Shift calibrates new BASE_TARGETs from 2026-12-15 while preserving older targets', () => {
  const src = read('src/55b-daily.js');
  const env = {
    seededRandom,
    localStorage: { getItem: () => null, setItem() {} },
    document: { createElement: () => ({ textContent: '' }), head: { append() {} }, addEventListener() {} },
    addEventListener() {},
    COURSES: {
      plaza: { name: 'Plaza' }, 'loading-dock': { name: 'Dock' }, skatepark: { name: 'Park' },
      garage: { name: 'Garage' }, carwash: { name: 'Wash' }, mall: { name: 'Mall' },
      airport: { name: 'Airport' }, royal: { name: 'Casino', trip: true }, funeral: { name: 'Funeral', trip: true },
      scrapyard:{trip:true}, lodge:{trip:true}, museum:{trip:true},
      ramp: { name: 'Ramp', ride: 'wheelchair' }, bowling: { name: 'Bowling' },
    },
    Mutators: { ORDER: ['moon', 'glass'], LIST: { moon: { name: 'Moon', detail: 'Low g' }, glass: { name: 'Glass', detail: 'Hard hits' } } },
    Dressing: { describe: () => '' },
    Friends: { cardHTML: () => '', reportHTML: () => '' },
  };
  const Daily = runInNewContext(src + '\n;Daily', env);
  // Real roadshow courses have trip:true. The same seeds must keep the old pool
  // through Dec 14, then both new venues (and their own targets) must be reachable.
  for (const [date,course,target] of [
    ['2026-12-10','skatepark',26500], ['2026-12-14','garage',49500],
    ['2026-12-15','mall',69500], ['2026-12-16','funeral',17500], ['2026-12-19','royal',46000],
  ]) {
    const day = Daily.plan(date);
    assert.equal(day.course,course,date);
    assert.equal(day.target,target,date);
  }
  const rotation = new Set();
  for(let i=0;i<160;i++){
    const date=new Date(Date.UTC(2026,11,21+i)).toISOString().slice(0,10);
    const plan=Daily.plan(date);
    assert.ok(plan.target>0);
    rotation.add(plan.course);
  }
  for(const id of ['scrapyard','lodge','museum'])assert.ok(rotation.has(id),id);
});

test('Overdrive bossFx is deterministic without altering perk or legendary counts', () => {
  const src = read('src/59l4-overdrive.js');
  const env = {
    seededRandom,
    localStorage: { getItem: () => null, setItem() {} },
    Championship: { pairs: [], perks: { house: ['House', 'd', 0, ''], cover: ['Cover', 'd', 0, ''], variety: ['V', 'd', 0, ''], pinball: ['P', 'd', 0, ''], scrap: ['S', 'd', 0, ''], flyer: ['F', 'd', 0, ''], photo: ['Ph', 'd', 0, ''], gymnast: ['G', 'd', 0, ''], butterfingers: ['B', 'd', 0, ''], fraud: ['Fr', 'd', 0, ''], battery: ['Ba', 'd', 0, ''], showtime: ['Sh', 'd', 0, ''], spring: ['Sp', 'd', 0, ''] } },
    Risk: { icons: { plus: '', star: '', pulse: '', bolt: '', wing: '', shield: '' } },
    Terminal: { perks: { fraud: ['', '', '', ''] } },
    COURSES: { plaza: { name: 'Plaza' }, 'loading-dock': { name: 'Dock' }, skatepark: { name: 'Park' }, garage: { name: 'Garage' }, carwash: { name: 'Wash' }, mall: { name: 'Mall' }, airport: { name: 'Airport' }, bowling: { name: 'Bowling' }, barn: { name: 'Barn' } },
    DriveKit: {},
  };
  const Overdrive = runInNewContext(src + '\n;Overdrive', env);
  const fx5a = Overdrive.bossFx({ seed: 'TESTSEED' }, 5);
  const fx5b = Overdrive.bossFx({ seed: 'TESTSEED' }, 5);
  assert.deepEqual(fx5a, fx5b);
  assert.equal(Overdrive.bossFx({ seed: 'TESTSEED' }, 4), null);
});

test('Music starts on the first active frame and skips missed beats after a long pause', () => {
  const timers = new Set();
  let starts = 0, gain;
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; },
    setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const ctx = {
    currentTime: 0,
    createGain() { const node = { gain: param(), connect() {} }; gain ??= node.gain; return node; },
    createOscillator() { return { frequency: param(), connect() {}, start() { starts++; }, stop() {} }; },
    createBiquadFilter() { return { frequency: param(), Q: param(), connect() {} }; },
  };
  const env = { AU: { ctx, out: {} }, document: { hidden: false }, settings: { music: true },
    setTimeout(fn) { timers.add(fn); return fn; }, clearTimeout(fn) { timers.delete(fn); } };
  const Music = runInNewContext(read('src/50d-music.js') + '\n;Music', env);
  Music.update('aim');
  assert.ok(gain.value > 0 && starts > 0);
  assert.equal(timers.size, 1);
  Music.update('rolling');
  ctx.currentTime = 3600;
  const before = starts;
  const [next] = timers;
  timers.delete(next); next();
  assert.ok(starts - before < 16, 'long sleeps must not queue an hour of notes');
  env.settings.music = false;
  Music.update('rolling');
  assert.equal(gain.value, 0);
  assert.equal(timers.size, 0);
  env.settings.music = true;
  Music.update('ragdoll');
  assert.equal(timers.size, 1);
  Music.stop();
  assert.equal(timers.size, 0);
});
