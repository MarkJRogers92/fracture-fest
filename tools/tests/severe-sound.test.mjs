import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function harness() {
  let now = 0;
  const made = [];
  function param(value = 0) { return { value, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} }; }
  function node(type) { return { type, gain: param(), frequency: param(440), Q: param(), pan: param(), connect() {}, disconnect() {}, start() {}, stop() {}, onended: null }; }
  const make = type => () => { const n = node(type); made.push(n); return n; };
  const ctx = { get currentTime() { return now; }, createGain: make('gain'), createOscillator: make('osc'), createBiquadFilter: make('filter'), createStereoPanner: make('pan'), createBufferSource: make('buffer') };
  const AU = { ctx, out: node('out'), noise: {} };
  const state = { AU, settings: { volume: 50, reactions: 'full' }, document: { hidden: false }, G: { cam: { yaw: 0 } }, camera: { position: { x: 0, z: 0 } }, Music: { calls: [], duck(...a) { this.calls.push(a); } }, Math, console };
  const source = fs.readFileSync(path.join(__dirname, '../../src/50e-impact-sound.js'), 'utf8') + '\nthis.sound=ImpactSound;';
  vm.runInNewContext(source, state);
  const oscs = () => made.filter(n => n.type === 'osc' || n.type === 'sine' || n.type === 'triangle');
  return { sound: state.sound, state, made, oscs, advance(s) { now = s; } };
}
const hard = { kind: 'metal', speed: 12, tier: 4 };

test('only severe hits get the low thump and soft ring', () => {
  const light = harness();
  assert.equal(light.sound.hit({ ...hard, tier: 3 }), true);
  assert.equal(light.oscs().length, 1);
  assert.equal(light.state.Music.calls.length, 0);
  const h = harness();
  assert.equal(h.sound.hit(hard), true);
  const freqs = h.oscs().map(n => n.frequency.value);
  assert.equal(freqs.length, 3);
  assert.ok(freqs.some(f => f < 45), 'body thump bends low');
  assert.ok(h.oscs().some(n => n.type === 'sine' && n.frequency.value > 250 && n.frequency.value < 700), 'soft ring stays mid-range');
  assert.ok(freqs.every(f => f < 1000));
  const glass = harness();
  glass.sound.hit({ kind: 'prop', material: 'glass', speed: 12, tier: 5 });
  assert.ok(glass.oscs().some(n => n.frequency.value > 600 && n.frequency.value < 700), 'ring is capped even for glass');
});

test('rapid severe hits never stack the layer or the duck', () => {
  const h = harness();
  assert.equal(h.sound.hit(hard, 1), true);
  assert.equal(h.oscs().length, 3);
  assert.equal(h.sound.hit(hard, 1.2), true, 'the hit itself still sounds');
  assert.equal(h.oscs().length, 4, 'but without a second thump and ring');
  assert.equal(h.state.Music.calls.length, 1);
  h.advance(.3);
  assert.equal(h.sound.hit(hard, 1.5), true);
  assert.equal(h.oscs().length, 7);
  assert.equal(h.state.Music.calls.length, 2);
});

test('the wheel bed ducks briefly and recovers', () => {
  const h = harness();
  h.sound.update(1 / 60, 'rolling', 12, 'cart', .5, 0);
  const bed = h.made.find(n => n.type === 'gain');
  const normal = bed.gain.value;
  assert.ok(normal > 0);
  h.sound.hit(hard);
  h.sound.update(1 / 60, 'rolling', 12, 'cart', .5, 0);
  assert.ok(bed.gain.value < normal * .5);
  h.advance(1);
  h.sound.update(1 / 60, 'rolling', 12, 'cart', .5, 0);
  assert.ok(Math.abs(bed.gain.value - normal) < 1e-9);
});

test('mute and hidden suppress impacts, and stop clears the volume dip', () => {
  const h = harness();
  h.state.document.hidden = true;
  assert.equal(h.sound.hit(hard), false);
  h.state.document.hidden = false;
  h.state.settings.volume = 0;
  assert.equal(h.sound.hit(hard), false);
  assert.equal(h.made.length, 0);
  assert.equal(h.state.Music.calls.length, 0);
  h.state.settings.volume = 50;
  h.sound.update(1 / 60, 'rolling', 12, 'cart', .5, 0);
  const normal = h.made.find(n => n.type === 'gain').gain.value;
  h.sound.hit(hard);
  h.sound.stop();
  h.sound.update(1 / 60, 'rolling', 12, 'cart', .5, 0);
  const fresh = h.made.filter(n => n.type === 'gain').at(-1);
  assert.ok(Math.abs(fresh.gain.value - normal) < 1e-9, 'stop clears a pending duck');
  assert.equal(h.sound.hit(hard, null), true, 'reset allows the severe layer again');
  assert.equal(h.state.Music.calls.length, 2);
});

test('replay sounds survive a frozen live clock and a backwards seek', () => {
  const h = harness();
  h.sound.hit(hard, 1);
  h.sound.hit(hard, null);
  h.sound.hit(hard, null);
  assert.equal(h.oscs().length, 9);
  assert.equal(h.state.Music.calls.length, 3);
});
