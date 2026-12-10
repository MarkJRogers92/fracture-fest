import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { seededRandom } from '../../src/modules/seeded-random.mjs';

// Daily draws its friends board from 55b2-friends.js, so the two load together
const modules = ['54-gear.js', '55b-daily.js', '55b2-friends.js', '55d-career.js']
  .map(name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8')).join('\n');
const care = 'ff-career-v1', wallet = 'ff-safety-gear-v1', daily = 'ff-daily-v1';
function boot(data = new Map(), failedKey) {
  const localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) {
      if (key === failedKey) throw new Error('simulated write failure');
      data.set(key, value);
    },
  };
  return runInNewContext(modules + '\n;({ Career, Gear, Daily })', {
    localStorage, document: { createElement: () => ({}), head: { append() {}, appendChild() {} }, querySelectorAll: () => [], addEventListener() {} },
    addEventListener() {}, seededRandom, fmt: n => n.toLocaleString('en-US'),
    Vehicles: { current: { id: 'cart' }, list: () => [{ id: 'cart', name: 'Shopping Cart' }] },
    Mutators: { ORDER: ['glass', 'moon'], LIST: { glass: { name: 'Glass' }, moon: { name: 'Moon' }, bighead: { name: 'Big Head' } }, force() {} },
    COURSES: { plaza: { name: 'Plaza' }, 'loading-dock': { name: 'Loading Dock' }, skatepark: { name: 'Skatepark' } },
    Unlocks: { PAINTS: [], invalidate() {} }, mode: 'arcade', chooseCourse() {},
  });
}
const arcade = (total, run = {}) => ({ safety: false, total, run });
function boardGoals(Career) {
  const root = { querySelectorAll: () => [] };
  Career.render(root);
  return [...root.innerHTML.matchAll(/<li class="(done|)"><i>[^<]+<\/i>([^<]+)<\/li>/g)]
    .map(([, done, label]) => ({ done: Boolean(done), label }));
}

test('invalid saves boot and retain unrelated valid progress', () => {
  for (const malformed of ['{', 'null', '{"stars":[]}', '{"stars":null,"pick":"constructor"}']) {
    const { Career } = boot(new Map([[care, malformed]]));
    assert.equal(Career.selected.id, 'first-day');
    assert.equal(Career.stars(), 0);
  }
  const { Career } = boot(new Map([[care, JSON.stringify({
    stars: { 'first-day': 9, freight: -7, 'perfect-bail': '2', madeUp: 3 }, pick: '__proto__',
  })]]));
  assert.equal(Career.stars(), 3);
  assert.equal(Career.selected.ch, 1);
  assert.equal(boot(new Map([[care, '{"stars":null,"pick":"freight"}']])).Career.selected.id, 'freight');
  const corruptedReceipt = boot(new Map([[care, '{"stars":{"first-day":2},"legacyPaid":null}']]));
  assert.equal(corruptedReceipt.Career.stars(), 2);
  assert.equal(corruptedReceipt.Gear.balance(), 0);
});

test('legacy stars retain spent credits and show no unverified goal identity', () => {
  const data = new Map([[care, JSON.stringify({ stars: { 'first-day': 2 }, pick: 'first-day' })],
    [wallet, JSON.stringify({ credits: 1, equipped: { helmet: 1 } })]]);
  const { Career, Gear } = boot(data);
  assert.equal(Gear.balance(), 1);
  assert.equal(Gear.level('helmet'), 1);
  assert.ok(boardGoals(Career).every(g => !g.done));
  Career.start();
  assert.equal(Career.finish(arcade(26000)).gained, 1);
  assert.equal(Gear.balance(), 9);
  assert.equal(boot(data).Gear.balance(), 9);
});

for (const failed of [care, wallet]) {
  test('independent save recovery after a failed ' + failed + ' write', () => {
    const data = new Map([[wallet, JSON.stringify({ credits: 6, equipped: { helmet: 1 } })]]);
    const first = boot(data, failed);
    first.Career.start();
    assert.equal(first.Career.finish(arcade(26000)).gained, 3);
    assert.equal(first.Gear.balance(), 30);
    // The player might spend the successfully paid credits before the failed
    // Career write has been retried.
    if (failed === care) {
      const paid = JSON.parse(data.get(wallet));
      data.set(wallet, JSON.stringify({ ...paid, credits: 4 }));
    }
    const restored = boot(data), balance = failed === care ? 4 : 30;
    assert.equal(restored.Career.stars(), 3);
    assert.equal(restored.Gear.balance(), balance);
    restored.Career.goNext(restored.Career.CONTRACTS[0]);
    restored.Career.start();
    assert.equal(restored.Career.finish(arcade(26000)).gained, 0);
    assert.equal(restored.Gear.balance(), balance);
    assert.equal(boot(data).Gear.balance(), balance);
  });
}

test('Head Case records the actual goals of the best single run', () => {
  const contracts = boot().Career.CONTRACTS;
  const stars = Object.fromEntries(contracts.slice(0, 13).map(c => [c.id, 3]));
  const data = new Map([[care, JSON.stringify({ stars, pick: 'head-case' })]]);
  const { Career } = boot(data);
  Career.start();
  Career.finish(arcade(40000, { concussion: 0 }));
  assert.deepEqual(boardGoals(Career).map(g => g.done), [false, false, true]);
  Career.finish(arcade(35000, { concussion: 1 }));
  Career.finish(arcade(40000, { concussion: 0 }));
  assert.deepEqual(boardGoals(boot(data).Career).map(g => g.done), [true, true, false]);
  assert.equal(Career.starsOf('head-case'), 2);
});

test('Trick Ticket credits full turns, including rotations on one landing', () => {
  const { Career } = boot(new Map([[care, JSON.stringify({ stars: { 'first-day': 3, briefing: 3, freight: 3 }, pick: 'trick-ticket' })]]));
  Career.start();
  Career.finish(arcade(0, { tricks: [{ turns: 5, kinds: ['flip'] }] }));
  assert.equal(Career.starsOf('trick-ticket'), 2);
  Career.finish(arcade(0, { tricks: [{ turns: 2, kinds: ['flip', 'roll'] }] }));
  assert.equal(Career.starsOf('trick-ticket'), 3);
});

test('the Career report shows how close each missed goal came', () => {
  const { Career } = boot(new Map([[care, JSON.stringify({ stars: { 'first-day': 3, briefing: 3, freight: 3 }, pick: 'trick-ticket' })]]));
  Career.start();
  const result = Career.finish(arcade(0, { tricks: [{ turns: 1, kinds: ['flip'] }], nearMiss: { kind: 'flip', pct: 89, label: 'FLIP 89%' } }));
  assert.match(result.html, /Land 2 full turns <small>1 of 2 · best flip 89%<\/small>/);
  assert.match(result.html, /hold ↑ or ↓ and ← or → together/);
  assert.doesNotMatch(result.html, /1 full turns/);
  assert.equal(result.best, 1, 'the report knows the contract is short of three stars, so Retry is the default');
  const first = boot(new Map());
  first.Career.start();
  assert.match(first.Career.finish(arcade(4200, {})).html, /Score 5,000 <small>4,200 of 5,000<\/small>/);
});

test('Daily ignores corrupt sibling entries and preserves cleared days after pruning', () => {
  const days = { invalid: false, '2023-02-30': { best: 999999 } };
  for (let i = 0; i < 60; i++) {
    const date = new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10);
    days[date] = { best: i === 0 ? 999999 : 5 };
  }
  days['2020-01-01'] = null;
  const data = new Map([[daily, JSON.stringify({ days })]]);
  const { Daily } = boot(data);
  assert.equal(Daily.metCount(), 1);
  Daily.begin();
  Daily.finish(0);
  assert.equal(Daily.metCount(), 1);
  const stored = JSON.parse(data.get(daily));
  assert.equal(Object.keys(stored.days).length, 60);
  assert.equal(stored.retiredClears, 1);
  assert.equal(stored.retiredThrough, '2024-01-01');
  const restored = boot(data).Daily;
  assert.equal(restored.metCount(), 1);
  const shift = restored.begin();
  restored.finish(shift.target);
  restored.finish(shift.target);
  assert.equal(restored.metCount(), 2);
});
