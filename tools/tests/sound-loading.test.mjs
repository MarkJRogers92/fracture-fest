import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../src/10-core.js', import.meta.url), 'utf8');
const loader = source.slice(source.indexOf('let soundFiles ='), source.indexOf('// ---------- small helpers'));
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture(inline = null) {
  const requests = [], decoded = [], timers = new Map();
  let timer = 0, active = 0, peak = 0;
  const files = ['rider_v1', 'cast_reactions', 'amb_plaza', 'slam', 'whoosh', 'amb_yard'];
  const context = {
    SHIPPED: { sfx: files },
    document: { getElementById: () => inline && { textContent: JSON.stringify(inline) } },
    decodeAsset: text => new Uint8Array([Number(text)]),
    fetch: async path => {
      requests.push(path);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    },
    setTimeout: fn => { timers.set(++timer, fn); return timer; },
  };
  runInNewContext(loader + '\nthis.load = loadSounds;', context);
  const consume = async (name, bytes) => {
    active++; peak = Math.max(peak, active);
    decoded.push([name, bytes.byteLength]);
    await tick();
    active--;
    return true;
  };
  return {
    load: priorities => context.load(consume, priorities), requests, decoded, timers,
    peak: () => peak,
    async drain() {
      for (let i = 0; i < 40; i++) {
        await tick();
        if (timers.size) {
          const [id, fn] = timers.entries().next().value;
          timers.delete(id); fn();
        }
      }
      await tick();
    },
  };
}

test('critical effects load first, changed selections are promoted and background effects load once', async () => {
  const f = fixture();
  f.load(['rider_v1', 'amb_plaza', 'slam']);
  await tick();
  assert.deepEqual(f.requests, ['sfx/rider_v1.mp3', 'sfx/amb_plaza.mp3', 'sfx/slam.mp3']);
  f.load(['cast_reactions', 'amb_yard', 'slam']);
  await tick();
  assert.deepEqual(f.requests.slice(3), ['sfx/cast_reactions.mp3', 'sfx/amb_yard.mp3']);
  await f.drain();
  assert.equal(f.requests.length, 6);
  assert.equal(new Set(f.requests).size, 6);
  assert.ok(f.peak() <= 3);
  assert.equal(f.decoded.length, 6);
});

test('offline sound data uses the same priority and never fetches', async () => {
  const f = fixture({ rider_v1: '1', slam: '2', amb_yard: '3' });
  f.load(['slam']);
  await tick();
  assert.deepEqual(f.decoded.map(x => x[0]), ['slam']);
  await f.drain();
  assert.deepEqual(f.requests, []);
  assert.equal(f.decoded.length, 3);
});
