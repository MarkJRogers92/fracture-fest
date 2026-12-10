import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// The Wardrobe spends from the Gear wallet, so the two load together. Rank is stubbed per test;
// Stats is left undefined because the Medical File arrives in a later release.
const modules = ['54-gear.js', '54b-wardrobe.js']
  .map(name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8')).join('\n');
const WALLET = 'ff-safety-gear-v1', KEY = 'ff-wardrobe-v1';

function boot({ data = new Map(), failedKey, rank = 0, credits } = {}) {
  if (credits !== undefined) data.set(WALLET, JSON.stringify({ credits }));
  const localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) {
      if (key === failedKey) throw new Error('simulated write failure');
      data.set(key, value);
    },
  };
  const element = () => ({ append() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, style: {} });
  const api = runInNewContext(modules + '\n;({ Gear, Wardrobe })', {
    localStorage,
    document: { createElement: element, head: { append() {}, appendChild() {} }, body: { append() {} }, querySelectorAll: () => [], addEventListener() {} },
    addEventListener() {}, Rank: { index: () => rank }, UI: { sound() {}, arrive() {} },
  });
  return { ...api, data };
}

test('fresh save owns only navy', () => {
  const { Wardrobe } = boot();
  assert.equal(Wardrobe.owned('navy'), true);
  assert.equal(Wardrobe.owned('cap'), false);
  assert.deepEqual({ ...Wardrobe.worn() }, { hat: null, back: null, film: 'navy' });
});

test('buy spends credits and wears', () => {
  const { Wardrobe, Gear, data } = boot({ credits: 100 });
  assert.equal(Wardrobe.buy('cone'), 'bought');
  assert.equal(Gear.balance(), 20);
  assert.equal(Wardrobe.worn().hat, 'cone');
  assert.ok(JSON.parse(data.get(KEY)).owned.includes('cone'));
});

test('short and owned and locked', () => {
  const poor = boot({ credits: 50 });
  assert.equal(poor.Wardrobe.buy('cone'), 'short');
  assert.equal(poor.Gear.balance(), 50);

  const rich = boot({ credits: 1000 });
  assert.equal(rich.Wardrobe.buy('cone'), 'bought');
  assert.equal(rich.Wardrobe.buy('cone'), 'owned');

  const nine = boot({ credits: 1000, rank: 9 });
  assert.equal(nine.Wardrobe.buy('crown'), 'locked');
  assert.equal(nine.Gear.balance(), 1000);
  const ten = boot({ credits: 1000, rank: 10 });
  assert.equal(ten.Wardrobe.buy('crown'), 'bought');
  assert.equal(ten.Gear.balance(), 650);
});

test('achievement-only items cannot be bought', () => {
  const { Wardrobe, Gear } = boot({ credits: 1000, rank: 10 });
  for (const id of ['halo', 'bandage', 'cape']) assert.equal(Wardrobe.buy(id), 'locked');
  assert.equal(Gear.balance(), 1000);
});

test('catalogue prices total 1,800 for everything on sale', () => {
  const { Wardrobe } = boot();
  const total = Object.values(Wardrobe.ITEMS).reduce((sum, item) => sum + (item.price || 0), 0);
  assert.equal(total, 1800);
});

test('malformed saves', () => {
  for (const bad of ['{', 'null', '{"owned":"cap"}', '[]']) {
    const { Wardrobe } = boot({ data: new Map([[KEY, bad]]) });
    assert.equal(Wardrobe.owned('cap'), false);
    assert.deepEqual({ ...Wardrobe.worn() }, { hat: null, back: null, film: 'navy' });
  }
  const { Wardrobe } = boot({ data: new Map([[KEY, '{"owned":["cap","nope"],"equipped":{"hat":"nope","film":"cap"}}']]) });
  assert.equal(Wardrobe.owned('cap'), true);
  assert.equal(Wardrobe.owned('nope'), false);
  assert.equal(Wardrobe.worn().hat, null);
  assert.equal(Wardrobe.worn().film, 'navy');
});

test('a worn item must be owned and in its own slot', () => {
  const { Wardrobe } = boot({ data: new Map([[KEY, '{"owned":["cap","iv"],"equipped":{"hat":"iv","back":"cap","film":"amber"}}']]) });
  assert.deepEqual({ ...Wardrobe.worn() }, { hat: null, back: null, film: 'navy' });
});

test('try-on is never saved', () => {
  const { Wardrobe, data } = boot({ credits: 1000 });
  Wardrobe.buy('cap');
  const stored = data.get(KEY);
  Wardrobe.tryOn('crown');
  assert.equal(Wardrobe.worn().hat, 'crown');
  assert.equal(Wardrobe.saved().hat, 'cap');
  assert.equal(data.get(KEY), stored);
  Wardrobe.tryOn('amber');
  assert.equal(Wardrobe.worn().film, 'amber');
  Wardrobe.endTryOn();
  assert.equal(Wardrobe.worn().hat, 'cap');
  assert.equal(Wardrobe.worn().film, 'navy');
  assert.equal(data.get(KEY), stored);
});

test('buying the item being tried on keeps it on', () => {
  const { Wardrobe } = boot({ credits: 1000 });
  Wardrobe.tryOn('visor');
  assert.equal(Wardrobe.buy('visor'), 'bought');
  Wardrobe.endTryOn();
  assert.equal(Wardrobe.worn().hat, 'visor');
});

test('a failed wardrobe write keeps the purchase for the session', () => {
  const { Wardrobe, Gear } = boot({ credits: 100, failedKey: KEY });
  assert.equal(Wardrobe.buy('cone'), 'bought');
  assert.equal(Wardrobe.owned('cone'), true);
  assert.equal(Wardrobe.worn().hat, 'cone');
  assert.equal(Gear.balance(), 20);
});

test('wearing an unowned item is refused', () => {
  const { Wardrobe } = boot();
  Wardrobe.wear('cap', 'hat');
  assert.equal(Wardrobe.worn().hat, null);
  Wardrobe.wear(null, 'film');
  assert.equal(Wardrobe.worn().film, 'navy');
});

test('wear and clear a slot', () => {
  const { Wardrobe } = boot({ credits: 1000 });
  Wardrobe.buy('cap'); Wardrobe.buy('cone');
  Wardrobe.wear('cap', 'hat');
  assert.equal(Wardrobe.worn().hat, 'cap');
  Wardrobe.wear(null, 'hat');
  assert.equal(Wardrobe.worn().hat, null);
});

test('onChange hears every change to what is worn', () => {
  const { Wardrobe } = boot({ credits: 1000 });
  const heard = [];
  Wardrobe.onChange(() => heard.push(Wardrobe.worn().hat));
  Wardrobe.buy('cap');
  Wardrobe.tryOn('cone');
  Wardrobe.endTryOn();
  assert.deepEqual(heard, ['cap', 'cone', 'cap']);
});

test('Gear.spend rejects bad input', () => {
  const { Gear } = boot({ credits: 100 });
  for (const cost of [0, -5, 1.5, 99999, NaN, '10']) assert.equal(Gear.spend(cost), false);
  assert.equal(Gear.balance(), 100);
  assert.equal(Gear.spend(40), true);
  assert.equal(Gear.balance(), 60);
});
