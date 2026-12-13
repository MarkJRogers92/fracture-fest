import assert from 'node:assert/strict';
import test from 'node:test';
import * as angles from '../../src/modules/camera-path.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' vs ' + b);
const pose = (yaw, pitch = .4, fov = 52) => ({ yaw, pitch, fov });

test('Replay angles are ordered and a centisecond scrub updates a pin without touching the next frame', () => {
  const keys = [];
  assert.equal(angles.sample(keys, 0), null);
  assert.ok(angles.pin(keys, 1 / 15, pose(2)));
  assert.ok(angles.pin(keys, 1 / 30, pose(3)));
  assert.ok(angles.pin(keys, .03, pose(4)));
  assert.deepEqual(keys, [{ time: 1 / 30, ...pose(4) }, { time: 1 / 15, ...pose(2) }]);
  assert.equal(angles.indexAt(keys, .07), 1);
  assert.equal(angles.indexAt(keys, .05), -1);
  assert.ok(!angles.pin(keys, 1, pose(NaN)));
  for (let n = 2; n < angles.limit; n++) assert.ok(angles.pin(keys, n, pose(n)));
  assert.ok(!angles.pin(keys, 30, pose(5)));
  assert.ok(angles.pin(keys, 3, pose(1)));
  assert.equal(keys.length, angles.limit);
  assert.equal(angles.sample(keys, 3).yaw, 1);
});

test('Camera pans the short way across the seam and eases into a zoom at any seek speed', () => {
  const keys = [], a = pose(Math.PI - .15, .3, 38), b = pose(-Math.PI + .15, .9, 62);
  angles.pin(keys, 1, a);
  angles.pin(keys, 3, b);
  const mid = angles.sample(keys, 2);
  near(mid.yaw, Math.PI);
  near(mid.pitch, .6);
  near(mid.fov, 50);
  near(angles.sample(keys, 2.999).fov, 61.999982006);
  assert.deepEqual(angles.sample(keys, 0), a);
  assert.deepEqual(angles.sample(keys, 3), b);
  assert.deepEqual(angles.sample(keys, 30), b);
  for (const fps of [24, 30, 60, 120]) {
    for (let i = 3 * fps; i > 0; i--) angles.sample(keys, i / fps);
    assert.deepEqual(angles.sample(keys, 2), mid);
  }
});

test('Reduced motion holds each angle until the next pin and manual drags never modify a key', () => {
  const keys = [];
  angles.pin(keys, 0, pose(4));
  angles.pin(keys, 1, pose(5));
  const view = angles.sample(keys, .999, true);
  assert.deepEqual(view, pose(4));
  view.yaw = 2;
  assert.deepEqual(angles.sample(keys, .999, true), pose(4));
  assert.deepEqual(angles.sample(keys, 1, true), pose(5));
});

test('Crash reel markers follow stretched time and do not leak across skipped footage', () => {
  const frames = [
    { originalTime: 2, time: 0, shot: 1 }, { originalTime: 3, time: 2, shot: 1 },
    { originalTime: 8, time: 2.03, shot: 2 }, { originalTime: 9, time: 3.03, shot: 2 },
  ];
  const at = time => angles.displayTime({ original: {}, frames }, time);
  assert.equal(at(1), null);
  assert.equal(at(2), 0);
  near(at(2.3), .6);
  assert.equal(at(3), 2);
  assert.equal(at(4), null);
  near(at(8.5), 2.53);
  assert.equal(at(9), 3.03);
  assert.equal(at(10), null);
  assert.equal(angles.displayTime({ frames }, 8.5), 8.5);
});

test('Automatic push anticipates a steep landing, with no change on soft hops, rising rebounds or a missing prediction', () => {
  const push = (seconds, speed) => angles.approach(seconds, speed, -9.81);
  assert.equal(push(Infinity, -15), 0);
  assert.equal(push(.9, -15), 0);
  assert.equal(push(.2, 6), 0);
  assert.equal(push(.1, -5), 0);
  assert.ok(push(.35, -11) > 0);
  assert.ok(push(.35, -11) < push(.15, -13));
  assert.equal(push(0, -15), 1);
});

// Drive the editor's actual handlers with a minimal transport. This also
// catches accidentally sharing the live mutable orbit with an edited key.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
test('Edit, replace, remove, undo clear, preview and capture use the same camera path', () => {
  const part = (file, start, end) => {
    const text = readFileSync(new URL('../../src/' + file, import.meta.url), 'utf8');
    return text.slice(text.indexOf('function ' + start + '('), text.indexOf('function ' + end + '('));
  };
  const elements = new Map();
  class Element {
    constructor() { this.style = {}; this.dataset = {}; this.options = []; }
    querySelectorAll() { return []; }
    querySelector() { return this; }
    append(el) { this.options.push(el); }
    replaceChildren(el) { this.options = [el]; }
    setAttribute() {}
    scrollIntoView() {}
    focus() {}
  }
  const get = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const playback = { time: 0, low: 0, high: 3, run: {}, playing: true, angles: [] };
  const ctx = {
    playback, ReplayAngles: angles, clip: null, settings: { motion: false },
    camera: { position: { x: 0, y: 2, z: -5 }, fov: 52 },
    RV: { chest: { g: { position: { x: 0, y: 0, z: 0 } } } },
    controls: { classList: { toggle() {}, contains() { return false; } } },
    $: get, document: { createElement: () => new Element() }, Option: Element,
    UI: { padMode: false }, coarsePointer: { matches: false },
    cinema() {}, tools() {}, setHudText(el, value) { el.textContent = value; },
    clamp: (n, a, b) => Math.max(a, Math.min(n,b)),
  };
  const editor = runInNewContext([
    part('59h-camera.js', 'moveOrbit', 'liveOrbit'),
    part('57-replay.js', 'pathView', 'open'),
    part('57-replay.js', 'seek', 'showAirControl'),
    'function draw(){ playback.originalTime = playback.time; const lens = playback.manualView || pathView();' +
    'camera.fov = lens?.fov ?? 52; if(playback.editing) syncEditor(); }',
    '({ editPath, pinAngle, orbit, pathView, previewPath, seek, clearAngles, removeAngle })',
  ].join('\n'), ctx);
  editor.editPath(true);
  assert.equal(playback.playing, false);
  editor.pinAngle();
  editor.seek(2);
  editor.orbit({ yaw: 1, pitch: .1, fov: 44 });
  editor.pinAngle();
  editor.orbit({ yaw: -.1, pitch: .1, fov: 38 });
  assert.equal(editor.pathView().fov, 44);
  editor.pinAngle();
  assert.equal(playback.angles.length, 2);
  assert.equal(editor.pathView().fov, 38);
  editor.clearAngles();
  assert.equal(playback.angles.length, 0);
  editor.clearAngles();
  editor.previewPath();
  assert.ok(playback.playing && playback.pathOn && !playback.editing);
  assert.equal(playback.time, 0);
  editor.seek(1);
  const mid = editor.pathView();
  near(mid.fov, 45);
  ctx.clip = {};
  editor.orbit({ yaw: 2, pitch: .7 });
  editor.pinAngle();
  assert.deepEqual(editor.pathView(), mid);
  assert.equal(playback.angles.length, 2);
  ctx.clip = null;
  editor.editPath(true);
  editor.seek(0);
  editor.removeAngle();
  assert.equal(editor.pathView().fov, 38);
  editor.removeAngle();
  assert.equal(playback.angles.length, 1);
  editor.seek(2);
  editor.removeAngle();
  editor.editPath(false);
  assert.ok(!playback.pathOn && !playback.manualView);
});
