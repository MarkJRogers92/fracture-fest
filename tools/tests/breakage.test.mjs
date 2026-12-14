import test from 'node:test';
import assert from 'node:assert/strict';
import { breakResponse, driftAt, landingAt } from '../../src/modules/breakage.mjs';

test('weak taps accumulate cosmetic wear even between stages and cannot break a prop', () => {
  const stages = [];
  let wear = 0;
  for (let i = 0; i < 30; i++) {
    const next = breakResponse(wear, 4, 32);
    assert.ok(!next.broken && next.wear >= wear && next.wear < 1);
    if (next.stage) stages.push(next.stage);
    wear = next.wear;
  }
  assert.deepEqual(stages, [1, 2, 3]);
  assert.ok(!breakResponse(wear, 31.99, 32).broken);
  for (const strength of [32, 50]) {
    assert.ok(breakResponse(0, strength, 32).broken);
    assert.ok(breakResponse(wear, strength, 32).broken);
  }
});

test('an invalid contact cannot corrupt existing wear or trigger a break', () => {
  for (const impulse of [0, -1, NaN, Infinity]) assert.deepEqual(breakResponse(.42, impulse, 22), { wear: .42 });
  assert.deepEqual(breakResponse(.42, 29, 0), { wear: .42 });
});

test('a delayed airborne piece has a reproducible endpoint on slopes with no reverse drift', () => {
  const from = { x: 1, y: 6, z: -2 }, vx = 3, vy = 2, vz = 6, drag = .82, slide = .14;
  const slope = (x,z) => -.04*x + .11*z;
  const { floor, land } = landingAt(from, vx, vy, vz, drag, .035, slide, slope);
  const d = driftAt(land + slide, drag);
  assert.ok(Math.abs(floor - (slope(1 + vx*d, -2 + vz*d) + .035)) < .001);
  assert.ok(Math.abs(from.y + vy*land - 4.905*land*land - floor) < 1e-6);
  for (const t of [.01, 1, 2, 4, 8]) assert.ok(driftAt(t, drag) > driftAt(t - .01, drag));
  const fallback = landingAt(from, vx, vy, vz, drag, .035, slide, () => NaN);
  assert.ok(Number.isFinite(fallback.land));
  assert.equal(fallback.floor, .035);
});
