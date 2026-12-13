import assert from 'node:assert/strict';
import test from 'node:test';
import { createRunClock } from '../../src/modules/run-clock.mjs';

test('interpolation reads the remainder without consuming a tick', () => {
  const clock = createRunClock();
  let steps = 0;
  for (const alpha of [.5, 0, .5, 0]) {
    clock.advance(1/120, () => { steps++; });
    assert.equal(clock.alpha, alpha);
  }
  assert.equal(steps, 2);
  clock.advance(1/144, () => {});
  clock.reset();
  assert.equal(clock.alpha, 0);
});

test('a minute of play takes the same steps at different refresh rates', () => {
  for (const hz of [24,30,50,59,60,75,90,120,144,165,240]) {
    const clock = createRunClock();
    let ticks = 0;
    for (let i = 0; i < hz * 60; i++) clock.advance(1 / hz, dt => {
      assert.equal(dt, 1 / 60);
      ticks++;
    });
    assert.equal(ticks, 3600, hz+' Hz');
  }
});

test('restart, invalid timestamps and report boundaries cannot leak time', () => {
  const clock = createRunClock(), tick = () => true;
  for (const dt of [-1, NaN, Infinity, 0, 1/120]) assert.equal(clock.advance(dt, tick), 0);
  clock.reset();
  assert.equal(clock.advance(1/120, tick), 0);
  assert.equal(clock.advance(1/120, tick), 1);
  assert.equal(clock.advance(.05, () => false), 1);
  assert.equal(clock.advance(1/120, tick), 0);
});
