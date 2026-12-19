// One prompt per moment: what a Crash Arcade run says at the bail window and in the air
// for a new player, a returning player and a player who has mastered the tricks.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href;
const MOVES = ['eject','dive','cannon','side','star','tuck','reach','kick','front','back','roll','spin','rebound'];
const PROFILES = {
  fresh: {},
  controller: {},
  returning: {'ff-stats-v1': {v:1, runs:{arcade:4, safety:0}}},
  mastered: {'ff-stats-v1': {v:1, runs:{arcade:40, safety:0}},
    'ff-stunts-v1': MOVES, 'ff-stunt-mastery-v1': Object.fromEntries(MOVES.map(id => [id, 5]))},
};
(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    const seen = {};
    for (const [name, save] of Object.entries(PROFILES)) {
      const page = await browser.newPage({viewport: {width: 1280, height: 720}});
      page.setDefaultTimeout(120000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(save => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('ff-tutorial-v1', 'done');
        localStorage.setItem('ff-settings-v1', JSON.stringify({arcadeControls:'advanced',quality: 'performance', motion: true}));
        for (const [key, value] of Object.entries(save)) localStorage.setItem(key, JSON.stringify(value));
      }, save);
      await page.goto(url + '?nointro&balanceSeed=hints', {timeout: 180000});
      await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
      await page.click('#startbtn');
      await page.waitForFunction(() => FF.G.state === 'aim');
      seen[name] = await page.evaluate(controller => {
        const text = id => { const el = document.getElementById(id); return el && !el.hidden && !el.classList.contains('fade-out') ? el.innerText.replace(/\s+/g, ' ').trim() : ''; };
        const step = (n = 1) => FF.advance(n / 30, 30, false);
        FF.manualFrames = true;
        step(6);
        FF.key('Space');
        for (let i = 0; i < 120 && FF.G.charge < 0.8; i++) step();
        FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 400 && FF.G.state === 'rolling' && (cue.hidden || cue.classList.contains('bail-soon')); i++) step();
        const bail = {state: FF.G.state, hint: text('hint'), style: text('style-line'), cue: text('huckLabel')};
        // a press in the window locks the bail in, and the rider leaves at the lip
        FF.key('Space'); step(); FF.key('Space', 'keyup');
        if (controller) FF.G.padSeen = true; // switch input device before leaving the lip
        for (let i = 0; i < 200 && FF.G.state === 'rolling'; i++) step();
        step(8);
        const air = {state: FF.G.state, hint: text('hint')};
        return {bail, air};
      }, name === 'controller');
      assert.deepEqual(errors, [], name + ' page errors');
      await page.close();
    }
    console.log(JSON.stringify(seen, null, 1));

    for (const [name, {bail, air}] of Object.entries(seen)) {
      assert.equal(bail.state, 'rolling', name + ' reached the bail window');
      assert.equal(air.state, 'ragdoll', name + ' bailed');
      // the basics are always there
      assert.match(bail.hint, /Bail when the .* turns orange/, name + ' bail prompt');
      assert.match(bail.hint, /Space to bail/, name + ' bail key');
      assert.match(bail.cue, /^BAIL WINDOW/, name + ' bail banner');
    }
    // a new player: bail on orange, then steer; nothing about Load, flips, poses or rebounds yet
    const fresh = seen.fresh;
    assert.doesNotMatch(fresh.bail.hint, /Shift|torpedo/i, 'no Load trick in the new player\'s bail hint');
    assert.equal(fresh.bail.style, '', 'no Load reminder under the score for a new player');
    assert.equal(fresh.bail.cue, 'BAIL WINDOW', 'no flip keys on the new player\'s bail banner');
    assert.match(fresh.air.hint, /steer your landing/i, 'a new player is told how to steer');
    assert.doesNotMatch(fresh.air.hint, /pose|rebound/i, 'no pose or rebound prompt for a new player');
    assert.match(seen.controller.air.hint, /left stick to steer/i);
    assert.doesNotMatch(seen.controller.air.hint, /hold A|arrows/i);
    // a returning player who has not learned the tricks sees every trick prompt
    const back = seen.returning;
    assert.match(back.bail.hint, /Hold Shift \+ bail · CART TORPEDO/i, 'the ride trick appears after a few runs');
    assert.match(back.bail.style, /HOLD SHIFT \/ LT TO LOAD/, 'the Load reminder appears after a few runs');
    assert.equal(back.bail.cue, 'BAIL WINDOW · HOLD + ARROW TO FLIP');
    assert.match(back.air.hint, /Hold Shift to pose · Release before impact/);
    assert.match(back.air.hint, /Tap Shift on the rebound cue/);
    // a player with Silver or better on every trick is not reminded of them
    const pro = seen.mastered;
    assert.doesNotMatch(pro.bail.hint, /Shift|torpedo/i, 'mastered: no Load trick prompt');
    assert.equal(pro.bail.style, '', 'mastered: no Load reminder');
    assert.equal(pro.bail.cue, 'BAIL WINDOW', 'mastered: no flip keys');
    assert.doesNotMatch(pro.air.hint, /pose|rebound/i, 'mastered: no pose or rebound prompt');
    console.log('PASS run hints: new, returning and mastered players');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
