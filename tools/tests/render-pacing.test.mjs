import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawingRatio} from '../../src/modules/render-pacing.mjs';
import {createRunClock} from '../../src/modules/run-clock.mjs';

test('Balanced limits supersampling and large screens without changing High or small phones', () => {
  assert.equal(drawingRatio('balanced',1280,720,2),1);
  assert.equal(drawingRatio('performance',844,390,3),.9);
  assert.equal(drawingRatio('balanced',1920,1080,2),.8);
  assert.equal(drawingRatio('high',1280,720,2),1.5);
  assert.equal(drawingRatio('stable',1440,900,2),1);
  for (const quality of ['balanced','performance','high','stable']) {
    assert.equal(drawingRatio(quality,640,400,.6),.6);
  }
});

test('a jittery 60 Hz screen still gets one draw per frame throughout the launch', () => {
  const clock = createRunClock();
  let prev = 0;
  for (let i = 1; i <= 600; i++) {
    const now = Math.round(i * 1000/60) + (i%2 ? -.5 : .5);
    assert.equal(clock.advance((now-prev)/1000, () => true, true), 1);
    prev = now;
  }
});

test('live pacing preserves simulation time, including missed frames and resets', () => {
  for (const hz of [24,30,50,59,60,75,90,120,144,165]) {
    const clock = createRunClock();
    let count = 0;
    for (let i = 1; i <= hz*10; i++) {
      count += clock.advance(1/hz, () => true, true);
      assert.ok(Math.abs(count-i*60/hz) < 1.0001);
    }
    assert.equal(count,600);
  }
  const clock = createRunClock();
  assert.equal(clock.advance(.016, () => true, true),1);
  assert.equal(clock.advance(.033, () => true, true),2);
  clock.reset();
  assert.equal(clock.advance(1/120, () => true, true),0);
  assert.equal(clock.alpha,.5);
});

test('tiny timestamp noise never makes the interpolated pose move backward', () => {
  const clock = createRunClock();
  let ticks = 0, last = -1;
  for (let i = 0; i < 600; i++) {
    ticks += clock.advance(1/120 + (i%2 ? .0001 : -.0001), () => true, false);
    const shown = ticks - 1 + clock.alpha;
    assert.ok(shown > last);
    last = shown;
  }
  assert.equal(ticks, 300);
});
