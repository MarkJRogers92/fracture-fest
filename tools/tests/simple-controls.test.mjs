import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFlightInput, directionPose, chargeRate, firstFlightScale } from '../../src/modules/simple-controls.mjs';

test('Simple slows the meter. Advanced keeps the existing rate', () => {
  assert.equal(chargeRate(false), 1.15);
  assert.equal(chargeRate(true), .65);
});
test('Simple uses the same four poses and analog dead zone as a manual pose', () => {
  assert.deepEqual([[0,0],[0,.3],[1,0],[-1,1],[0,1],[0,-1]].map(a => directionPose(...a)),
    ['star','star','kick','kick','reach','tuck']);
});
test('releasing the charge button alone never queues a pose', () => {
  const input = makeFlightInput();
  input.remember(1,0);
  input.release(1,0);
  assert.equal(input.pose, null);
});
test('a queued bail remembers the last non-neutral direction across key releases', () => {
  const input = makeFlightInput();
  input.press(1,0);
  input.remember(0,-1);
  input.remember(0,0);
  assert.equal(input.pose, null);
  assert.equal(input.next, 'tuck');
  input.release(0,0);
  input.remember(1,0);
  input.release(0,1);
  assert.equal(input.pose, 'tuck');
  assert.equal(input.held, false);
});
test('repressing flail clears a pose and cancel or impact cannot trigger one', () => {
  const input = makeFlightInput();
  input.press(0,0);
  input.release(0,1);
  assert.equal(input.pose, 'reach');
  input.press(0,0);
  assert.equal(input.pose, null);
  input.release(0,0);
  assert.equal(input.pose, 'star');
  input.reset();
  input.press(0,-1);
  input.reset();
  input.release(0,-1);
  assert.equal(input.pose, null);
  assert.equal(input.next, 'star');
});
test('first second assist respects stronger slow motion and restores the original scale', () => {
  assert.equal(firstFlightScale(true,.99,undefined),.34);
  assert.equal(firstFlightScale(true,.2,.18),.18);
  assert.equal(firstFlightScale(true,1,undefined),undefined);
  assert.equal(firstFlightScale(true,2,.48),.48);
  assert.equal(firstFlightScale(false,0,undefined),undefined);
});
