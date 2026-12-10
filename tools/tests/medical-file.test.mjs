import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Lifetime stats and achievements (1.46). Stats, the Wardrobe and the Gear wallet load together, with stubs for
// the courses, rides, Rank, Career, Iron, Daily and Friends that the save-based achievements read.
const modules = ['54-gear.js', '54b-wardrobe.js', '55f-stats.js']
  .map(name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8')).join('\n');
const KEY = 'ff-stats-v1', WALLET = 'ff-safety-gear-v1';
const COURSES = { plaza: {}, 'loading-dock': {}, skatepark: {}, garage: {}, carwash: {}, ramp: {} };
const RIDES = ['cart', 'wheelchair', 'wagon', 'chair', 'gurney'];

function boot({ data = new Map(), rank = 0, stars = 0, maxStars = 81, ironBest = 0, mine = {}, friends = [] } = {}) {
  const localStorage = { getItem: key => data.get(key) ?? null, setItem(key, value) { data.set(key, value); } };
  const element = () => ({ append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, style: {} });
  const api = runInNewContext(modules + '\n;({ Gear, Wardrobe, Stats })', {
    localStorage,
    document: { createElement: element, head: { append() {}, appendChild() {} }, body: { append() {} }, querySelectorAll: () => [], addEventListener() {} },
    addEventListener() {}, UI: { sound() {}, arrive() {} },
    COURSES, Vehicles: { list: () => RIDES.map(id => ({ id })) },
    Rank: { index: () => rank, RANKS: Array.from({ length: 11 }, (_, i) => [i === 10 ? 'Chief of Crash' : 'Rank ' + i, i * 100]) },
    Career: { stars: () => stars, CONTRACTS: { length: maxStars / 3 } },
    Iron: { best: () => ironBest },
    Daily: { recentBests: () => ({ ...mine }) },
    Friends: { list: () => friends },
  });
  return { ...api, data };
}

let n = 0;
const run = (extra = {}) => ({ runId: 'run-' + (++n), mode: 'arcade', course: 'plaza', ride: 'cart', score: 1000, bill: 5000, fractures: 1, bones: [], maxAir: 1.2, combo: 2, calledLong: false, fullHouse: false, ...extra });
const ids = earned => [...earned].map(e => e.id);

test('first run', () => {
  const { Stats } = boot();
  const { earned } = Stats.record(run());
  assert.ok(ids(earned).includes('first-admission'));
  assert.equal(Stats.data().runs.arcade, 1);
  assert.equal(Stats.data().runs.safety, 0);
  assert.equal(Stats.has('first-admission'), true);
});

test('the same run records once', () => {
  const { Stats } = boot();
  const entry = run();
  Stats.record(entry);
  const again = Stats.record(entry);
  assert.deepEqual(ids(again.earned), []);
  assert.equal(Stats.data().runs.arcade, 1);
});

test('bones accumulate and ribs fold', () => {
  const { Stats } = boot();
  Stats.record(run({ bones: ['femur-L', 'ribs-L-5'] }));
  Stats.record(run({ bones: ['femur-L'] }));
  assert.equal(Stats.data().bones['femur-L'], 2);
  assert.equal(Stats.data().bones['ribs-L'], 1);
  assert.equal(Stats.data().bones['ribs-L-5'], undefined);
});

test('bone-collector unlocks the bandage', () => {
  const { Stats, Wardrobe } = boot();
  assert.equal(Wardrobe.unlocked('bandage'), false);
  const { earned } = Stats.record(run({ bones: Stats.SKELETON_KEYS.slice(0, 10) }));
  assert.equal(Stats.has('bone-collector'), true);
  assert.equal(Wardrobe.unlocked('bandage'), true);
  assert.equal(Wardrobe.owned('bandage'), true);
  assert.equal(earned.find(e => e.id === 'bone-collector').unlocks, 'bandage');
});

test('complete-skeleton unlocks the crown below rank 11', () => {
  const { Stats, Wardrobe } = boot({ rank: 3 });
  assert.equal(Wardrobe.unlocked('crown'), false);
  Stats.record(run({ bones: [...Stats.SKELETON_KEYS] }));
  assert.equal(Stats.has('complete-skeleton'), true);
  assert.equal(Wardrobe.unlocked('crown'), true);
});

test('sync grants from an old save', () => {
  const data = new Map([[WALLET, JSON.stringify({ credits: 10, milestoneClaims: ['gold'] })]]);
  const { Stats } = boot({ data, rank: 10 });
  const first = ids(Stats.sync());
  assert.ok(first.includes('gold-circuit'));
  assert.ok(first.includes('chief-of-crash'));
  assert.ok(!first.includes('first-admission'), 'no run has been recorded');
  assert.deepEqual(ids(Stats.sync()), []);
});

test('sync: iron lap 3, every Career star and top of the friends board', () => {
  const today = '2026-12-10';
  const { Stats } = boot({ ironBest: 10, stars: 81, mine: { [today]: 30000 }, friends: [{ id: 'a', nick: 'Sparky', days: { [today]: 20000 } }] });
  const got = ids(Stats.sync());
  for (const id of ['iron-patient', 'season-finale', 'top-of-board']) assert.ok(got.includes(id), id);

  const short = boot({ ironBest: 9, stars: 80, mine: { [today]: 30000 }, friends: [{ id: 'a', nick: 'Sparky', days: { [today]: 40000 } }] });
  assert.deepEqual(ids(short.Stats.sync()), [], 'lap 2, one star short and second on the board earn nothing');
  const alone = boot({ mine: { [today]: 30000 }, friends: [{ id: 'a', nick: 'Sparky', days: {} }] });
  assert.deepEqual(ids(alone.Stats.sync()), [], 'first of one is not the top of a board');
});

test('run achievements: hang time, chain reaction, called it, full house, every course and ride', () => {
  const { Stats } = boot();
  const got = new Set();
  const add = entry => ids(Stats.record(entry).earned).forEach(id => got.add(id));
  add(run({ maxAir: 1.95, combo: 7.75 }));
  assert.ok(!got.has('hang-time') && !got.has('chain-reaction'));
  assert.equal(Stats.AIR_GOAL, 2.0, 'hang time is 2 s: a probe of good runs never reached 3 s');
  add(run({ maxAir: 2.0, combo: 8, calledLong: true, fullHouse: true }));
  for (const id of ['hang-time', 'chain-reaction', 'called-it', 'full-house']) assert.ok(got.has(id), id);
  for (const course of Object.keys(COURSES)) add(run({ course }));
  assert.ok(got.has('every-course'));
  assert.ok(!got.has('every-ride'));
  for (const ride of RIDES) add(run({ ride, mode: 'safety' }));
  assert.ok(got.has('every-ride'));
  assert.equal(Stats.data().runs.safety, RIDES.length);
});

test('run counts: regular and frequent flyer', () => {
  const { Stats } = boot();
  for (let i = 0; i < 49; i++) Stats.record(run());
  assert.equal(Stats.has('regular'), false);
  Stats.record(run());
  assert.equal(Stats.has('regular'), true);
  for (let i = 0; i < 200; i++) Stats.record(run());
  assert.equal(Stats.has('frequent-flyer'), true);
});

test('malformed stats boot', () => {
  for (const bad of ['{', 'null', '{"bones":[]}', '{"runs":{"arcade":-3}}', '[]', '"x"', '{"got":{"made-up":"2026-01-01"},"bones":{"femur-L":"9"}}']) {
    const { Stats } = boot({ data: new Map([[KEY, bad]]) });
    const d = Stats.data();
    assert.equal(d.runs.arcade, 0, bad); assert.equal(d.runs.safety, 0, bad);
    assert.deepEqual({ ...d.bones }, {}, bad);
    assert.equal(Stats.has('made-up'), false);
    Stats.record(run());
    assert.equal(Stats.data().runs.arcade, 1, bad);
  }
});

test('numbers are clamped', () => {
  const { Stats } = boot();
  Stats.record(run({ score: NaN, maxAir: -1, bill: 1e20, fractures: Infinity, combo: 'x' }));
  const d = Stats.data();
  assert.equal(d.score, 0);
  assert.equal(d.maxAir, 0);
  assert.equal(d.bill, 10_000_000);
  assert.equal(d.fractures, 0);
  assert.equal(d.combo, 0);
  assert.ok(Number.isFinite(d.bill));
});

test('data() is a copy and the save survives a reload', () => {
  const data = new Map();
  const first = boot({ data });
  first.Stats.record(run({ bones: ['skull'] }));
  const copy = first.Stats.data();
  copy.runs.arcade = 99; copy.bones.skull = 99;
  assert.equal(first.Stats.data().runs.arcade, 1);
  const second = boot({ data });
  assert.equal(second.Stats.data().runs.arcade, 1);
  assert.equal(second.Stats.data().bones.skull, 1);
  assert.equal(second.Stats.has('first-admission'), true);
  assert.match(second.Stats.data().since, /^\d{4}-\d\d-\d\d$/);
});

test('sixteen achievements with names; unlocks match the Wardrobe', () => {
  const { Stats, Wardrobe } = boot();
  assert.equal(Stats.ACHIEVEMENTS.length, 16);
  assert.equal(new Set(Stats.ACHIEVEMENTS.map(a => a.id)).size, 16);
  for (const a of Stats.ACHIEVEMENTS) { assert.ok(a.name && a.blurb, a.id); if (a.unlocks) assert.equal(Wardrobe.ITEMS[a.unlocks].unlock.achievement, a.id); }
  assert.deepEqual([...Stats.ACHIEVEMENTS.filter(a => a.unlocks).map(a => a.unlocks)].sort(), ['bandage', 'cape', 'crown', 'halo']);
});
