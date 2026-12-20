import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fractureShot, worstFracture, reboundSpeed } from '../../src/modules/fracture.mjs';

const hit = (run, tier, speed, cool = 0, left = 0, mode = 'cinematic') =>
  fractureShot(run, mode, { tier, part: tier === 4 ? 'footL' : 'chest' }, speed, cool, left);

test('one close-up covers a pileup and gives priority to a slower compound fracture', () => {
  const run = {}, shot = hit(run, 4, 15);
  assert.equal(shot.length, .8);
  assert.ok(shot.cut);
  assert.equal(hit(run, 5, 12, 1.55, .65), shot);
  assert.equal(shot.part, 'chest');
  assert.equal(shot.length, 1.25);
  assert.equal(shot.extra, 1.25 - .8);
  hit(run, 5, 12, 1, .6);
  assert.equal(shot.extra, .25);
  assert.equal(shot.count, 3);
  for (let i = 0; i < 8; i++) hit(run, 5, 18, .7, .3);
  assert.equal(shot.extra, 0);
  assert.equal(shot.length, 1.5);
  assert.equal(hit(run, 5, 19).length, .8);
});

test('a compound can break through cooldown once, even after the first shot ends', () => {
  const run = {};
  hit(run, 4, 16);
  assert.equal(hit(run, 4, 18, .5), null);
  const upgrade = hit(run, 5, 14, .4);
  assert.ok(upgrade.cut);
  assert.equal(upgrade.length, 1.25);
  assert.equal(hit(run, 5, 19, .2), null);
  assert.equal(hit({}, 5, 18).length, 1.5);
});

test('standard retains short shots, off and hairlines never start one', () => {
  const run = {};
  assert.equal(hit(run, 5, 19, 0, 0, 'off'), null);
  assert.equal(hit(run, 3, 12), null);
  assert.deepEqual(run, {});
  assert.equal(hit(run, 4, 14, 0, 0, 'standard').length, .75);
  assert.equal(hit(run, 5, 20, 1, .6, 'standard'), null);
  assert.equal(run.extendedBreak, undefined);
});

test('the fracture clip uses the first recorded frame with the worst break, ignoring concussions', () => {
  const frames = [{ diagnoses: 0, time: 1 }, { diagnoses: 2, time: 2 }, { diagnoses: 4, time: 3 }];
  const injuries = [{tier:5,pts:5000}, {tier:4,pts:4000,fracture:true},
    {tier:5,pts:90,fracture:true}, {tier:5,pts:200,fracture:true}];
  assert.deepEqual(worstFracture(injuries, frames), { time: 3, injury: injuries[3] });
  assert.equal(worstFracture(injuries.slice(0,1), frames), null);
  assert.equal(worstFracture(injuries, []), null);
});

test('hard contacts return bounded normal speed without doubling solver bounces', () => {
  assert.equal(reboundSpeed(16, 0, 2, undefined), 0);
  assert.equal(reboundSpeed(6, 0, 2, 1), 0);
  assert.equal(reboundSpeed(16, 0, 2, .6), 0);
  assert.equal(reboundSpeed(16, -1, 2, 1), 0);
  assert.equal(reboundSpeed(16, 3, 2, 1), 0);
  const limb = reboundSpeed(16, .3, 2, 1), torso = reboundSpeed(16, .3, 14, 1);
  assert.ok(limb > torso && torso > 0);
  assert.ok(limb + .3 <= 1.8);
  assert.equal(reboundSpeed(16, .3 + limb, 2, 1), 0);
});

test('an extreme hit promotes a previously uncut scan and only adds time once', () => {
  const run = { cutV: 15 };
  assert.equal(hit(run, 4, 10).cut, false);
  const upgrade = hit(run, 5, 18, 1.6, .7);
  assert.equal(upgrade.cut, true);
  assert.equal(run.cutV, 18);
  let duration = .8 + upgrade.extra;
  duration += hit(run, 4, 12, 1.6, .7).extra;
  assert.equal(duration, 1.5);
});
