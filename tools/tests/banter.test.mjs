import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { banter, banterTopics, makeBanterDeck, banterKey } from '../../src/modules/banter.mjs';

const clean = { injuries: [] };
const hit = { injuries: [{ key: 'skull' }, { part: 'pelvis' }], style: { rebounds: 1, poses: 2 }, fractures: 6 };

test('Every course has original, short, voiced-as-printed material', () => {
  const quotes = Object.values(banter).flat();
  assert.ok(quotes.length >= 220);
  assert.equal(new Set(quotes.map(q => q.text)).size, quotes.length);
  for (const { speaker, text } of quotes) {
    assert.ok(speaker && text.trim() === text && text.length <= 90, text);
  }
  for (const course of ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp', 'mall', 'airport', 'bowling'])
    assert.ok(banter[course].length >= 12, course);
  assert.deepEqual(banterTopics(clean, 'garage', 'cart', { passed: true }), ['garage', 'cart', 'clean', 'passed']);
  assert.deepEqual(banterTopics(hit, 'mall', 'gurney', { passed: false }),
    ['mall', 'gurney', 'injury', 'missed', 'rebound', 'style', 'pileup', 'head', 'seat']);
});

test('Every printed line has its own recorded read, and no recording is orphaned', () => {
  const keys = Object.values(banter).flat().map(q => banterKey(q.text));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(banterKey('a'), 'e40c292c'); // FNV-1a 32-bit reference value
  const clips = readdirSync(new URL('../../assets/voice/', import.meta.url)).filter(f => f.endsWith('.mp3'));
  assert.deepEqual(clips.map(f => f.slice(0, -4)).sort(), [...keys].sort());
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

function fixture() {
  const source = name => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8');
  const timers = new Set(), spoken = [], voices = [], played = [], fetched = [];
  let note = null;
  const caption = {}, totals = { querySelector: () => note, append: n => { note = n; } };
  const synth = {
    getVoices: () => voices, speak: line => spoken.push(line), cancel() { this.cancelled = true; },
  };
  const ctx = {
    currentTime: 0, state: 'running',
    decodeAudioData: async () => ({ duration: 1 }),
    createGain: () => ({ gain: { cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect(to) { this.to = to; } }),
    createBufferSource: () => ({ playbackRate: {}, start() { played.push(this); }, stop() { this.stopped = true; }, connect(to) { this.to = to; } }),
  };
  const globals = {
    settings: { volume: 40, banter: 'normal', captions: true }, AU: { ctx, dry: { bus: 'dry' } }, Vehicles: { current: { id: 'chair' } },
    activeCourse: { id: 'garage' }, G: { state: 'rolling' }, Replay: { active: false }, RUN: clean, isSafety: () => false,
    document: {
      getElementById: id => id.startsWith('vo-') ? null : caption, head: { append() {} }, addEventListener() {}, querySelector: () => totals,
      createElement: () => ({ append(...nodes) { this.nodes = nodes; } }),
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    window: { speechSynthesis: synth, addEventListener() {} },
    setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn),
    makeBanterDeck, banterKey, rand: () => 1, SHIPPED: { voice: [] },
    fetch: async url => { fetched.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
    loadSounds: visit => ['vo_chair', 'vo_okay', 'pa_cart', 'fall'].forEach(name => visit(name)),
  };
  const api = runInNewContext(source('50b-sfx.js') + '\n' +
    source('50c-banter.js').replace(/^import .*$/m, '') + '\n({ SFX, Banter })', globals);
  const flush = () => { for (const fn of timers) { timers.delete(fn); fn(); } };
  return { ...globals, ...api, flush, caption, synth, voices, spoken, played, fetched, report() { note = null; api.Banter.showReport(); return note; } };
}

test('The ride complaint survives retry history, respects a clock floor, and stops on demand', async () => {
  const { SFX, settings, AU, caption, flush } = fixture();
  SFX.load(); await Promise.resolve();
  const ride = () => { SFX.reset(); SFX.fall(); };
  ride();
  assert.match(caption.textContent, /ergonomic/);
  for (let i = 1; i <= 4; i++) { AU.ctx.currentTime += 5; ride(); assert.equal(caption.textContent, ''); }
  AU.ctx.currentTime += 20; ride();
  assert.match(caption.textContent, /ergonomic/);
  SFX.settle({ ...clean, fractures: 0 }, false);
  settings.banter = 'reports'; SFX.banterChanged(); flush();
  assert.equal(caption.textContent, '');
  assert.equal(SFX.recent.includes('vo_okay'), false);
  assert.equal(SFX.announce(), null);
  assert.equal(SFX.recent.filter(x => x === 'vo_chair').length, 2);
});

test('Report narration uses only local English voices, obeys volume, and never leaks across retries', () => {
  const { settings, voices, synth, spoken, SFX, report, G, flush } = fixture();
  G.state = 'report';
  voices.push({ localService: false, lang: 'en-US' }, { localService: true, lang: 'fr' });
  settings.banter = 'extra'; report(); flush();
  assert.equal(spoken.length, 0);
  voices.push({ localService: true, lang: 'en-GB' });
  report(); SFX.reset(); flush();
  settings.volume = 0; report(); flush();
  settings.volume = 40; settings.banter = 'normal'; report(); flush();
  settings.banter = 'reports'; assert.ok(report()); flush();
  settings.banter = 'off'; assert.equal(report(), null);
  assert.equal(spoken.length, 0);
  settings.banter = 'extra'; const note = report(); flush();
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, note.nodes[2].textContent);
  assert.equal(spoken[0].voice, voices[2]);
  assert.equal(spoken[0].volume, 0.4);
  SFX.reset(); assert.equal(synth.cancelled, true);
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
