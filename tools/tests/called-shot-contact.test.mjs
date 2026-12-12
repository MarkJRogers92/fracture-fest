import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../src/59f-called.js', import.meta.url), 'utf8');
// 1.70 uses the tour flag to suppress off-topic requests on the Stunt Circuit.
// Supply that dependency alongside Tutorial, keeping the original two contact cases in free Arcade.
function fixture(stunt=false, party=false) {
  // the request is feet on the Parkade, where it pays the standard ×1.5 (on the Steps feet is a safe bet)
  const run = { score: 0 }, game = { simT: 0, state: 'ragdoll' }, air = { flying: true };
  const chip = { dataset: {} }, pos = { x: 0, y: 1, z: 0 };
  const shot = vm.runInNewContext(source + '\nCalledShot', {
    $: () => chip, RUN: run, G: game, isSafety: () => false, Tutorial: { active: false }, Circuit: { stunt }, LaneParty: {active: party},
    activeCourse: { id: 'garage' }, Aerial: { airborne: () => air.flying }, Tricks: { landingType: part => part.replace(/[LR]$/, '') },
    RB: { chest: { translation: () => pos } }, Crowd: { hype() {} }, HUD: { pop() {} }, AU: {}, fmt: n => String(n),
    spawnText() {}, V3() {}, hypeMult: () => 1.2,
  });
  shot.start(() => 0); // feet
  function step(seconds) { game.simT += seconds; shot.step(seconds); }
  return { shot, run, game, air, step };
}

test('Lane Party keeps the called shot off the pin scoreboard', () => {
  const {shot} = fixture(false,true);
  assert.equal(shot.want, null);
});

test('Stunt Circuit keeps called shots off even on a valid landing', () => {
  const { shot, run, step } = fixture(true);
  step(0.6);
  shot.contact('footR', { name: 'Steps' }, 1, 2000);
  step(1 / 120);
  assert.equal(shot.state, 'off');
  assert.equal(shot.want, null);
  assert.equal(run.called, undefined);
  assert.equal(run.score, 0);
});

test('a low forecast, a side impact and a ceiling hit leave the request open', () => {
  const { shot, run, air, step } = fixture();
  step(0.5);
  air.flying = false;
  shot.contact('head', { name: 'Rail' }, 0.05, 6000);
  shot.contact('forearmR', { name: 'Ceiling' }, -1, 10000);
  step(1 / 120);
  assert.equal(shot.state, 'open');
  assert.equal(run.score, 0);
  assert.equal(run.called.landed, '');
});

test('a short hop is ineligible and simultaneous support uses the strongest upward force', () => {
  const { shot, run, game, step } = fixture();
  shot.contact('footR', { name: 'Steps' }, 1, 2000);
  step(0.2);
  assert.equal(shot.state, 'open');
  step(0.34);
  shot.contact('pelvis', { name: 'Steps' }, 1, 2000);
  step(0.001);
  assert.equal(shot.state, 'open');
  step(0.4);
  shot.contact('pelvis', { name: 'Post' }, 0.4, 9000);
  shot.contact('footL', { name: 'Landing' }, 1, 5000);
  step(0.001);
  assert.equal(shot.state, 'hit');
  assert.equal(run.called.landed, 'feet');
  assert.equal(run.called.surface, 'Landing');
  assert.equal(run.score, 1800);
  assert.equal(shot.mult(), 1.5);
  shot.credit(150);
  assert.equal(run.called.bonus, 1850);
  assert.match(shot.reportRow(), /Landed feet first on Landing after 0.40 s/);
  assert.match(shot.reportRow(), /\+1800 and ×1.5/);
  game.simT += 1;
  shot.contact('head', { name: 'Steps' }, 1, 8000);
  shot.step(0.01);
  shot.credit(150);
  assert.equal(shot.mult(), 1);
  assert.equal(run.called.bonus, 1850);
});
