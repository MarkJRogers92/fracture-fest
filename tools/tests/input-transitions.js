const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 760, height: 500 }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Bronze', burden: 5 } }));
      const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      window.testPad = pad;
      navigator.getGamepads = () => [window.testPad];
    });
    const url = pathToFileURL(path.resolve(process.env.FF_BUILD || path.join(__dirname, '../../index.html')));
    url.searchParams.set('tutorial', '');
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF || document.querySelector('#loading')?.textContent.includes('could not start'), null, { timeout: 120000 });
    assert.ok(await page.evaluate(() => !!window.FF), errors.join(' '));
    const click = id => page.evaluate(id => document.querySelector(id).click(), id);
    const state = () => page.evaluate(() => [FF.G.state, FF.mode, FF.course.id, !!FF.Career.active, !!FF.Daily.active, FF.Iron.active, FF.Tutorial.active]);
    const quit = async () => { await click('#settingsbtn'); await click('#exit-run'); };
    await click('#dailybtn');
    assert.deepEqual(await state(), ['aim', 'arcade', await page.evaluate(() => FF.Daily.active.course), false, true, false, false]);
    await quit();
    await legacyMode(page, 'safety');
    await legacyMode(page, 'iron');
    await page.click('#ironbtn');
    assert.deepEqual(await state(), ['aim', 'safety', 'plaza', false, false, true, false]);
    await quit();
    await click('[data-mode="career"]');
    await click('#startbtn');
    assert.equal((await state())[3], true);
    await click('#settingsbtn');
    await click('#pm-tutorial');
    assert.deepEqual(await state(), ['aim', 'arcade', 'plaza', false, false, false, true]);
    assert.deepEqual(await page.evaluate(() => FF.Mutators.active()), []);
    await click('.tut-skip');
    await quit();
    assert.deepEqual(await state(), ['title', 'safety', 'plaza', false, false, false, false]);
    await click('[data-mode="arcade"]');
    await click('#startbtn');

    const reset = await page.evaluate(() => {
      FF.advance(0.1, 60, false);
      const dots = FF.scene.children.find(o => o.isInstancedMesh && o.geometry.type === 'PlaneGeometry' && o.count === 9);
      const lastX = () => dots.instanceMatrix.array[16 * (dots.count - 1) + 12];
      const straight = lastX();
      FF.key('ArrowLeft'); FF.advance(0.3, 60, false); FF.key('ArrowLeft', 'keyup');
      const steered = lastX();
      FF.key('KeyR'); FF.key('KeyR', 'keyup'); FF.advance(0.1, 60, false);
      const retried = lastX();
      // Synthetic pointer events have no OS pointer to capture.
      const button = document.getElementById('touch-action');
      button.setPointerCapture = () => {};
      button.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9 }));
      delete button.setPointerCapture;
      FF.advance(0.2, 60, false);
      const charging = FF.G.charge > 0;
      button.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 9 }));
      FF.advance(1/60, 60, false);
      return { steered: steered !== straight, centered: FF.G.aimYaw === 0 && retried === straight, charging,
        canceled: !FF.G.charging && FF.G.charge === 0 && document.querySelector('.power-value').textContent === '0%' };
    });

    // Use the actual animation frame poll for the gamepad edges; FF.advance is physics only.
    const edge = (index, pressed) => page.evaluate(async ([i, down]) => {
      testPad.buttons[i].pressed = down;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [FF.G.state, FF.G.actionHeld, FF.G.wantsFlail];
    }, [index, pressed]);
    await edge(0, true);
    assert.equal(await page.evaluate(() => FF.G.charging), true);
    assert.ok(await page.evaluate(() => FF.G.charge > 0));
    await page.evaluate(async () => {
      const pad = testPad;
      window.testPad = null;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      pad.buttons[0].pressed = false;
      window.testPad = pad;
    });
    assert.deepEqual(await page.evaluate(() => [FF.G.state, FF.G.charging, FF.G.actionHeld]), ['aim', false, false]);
    reset.disconnected = await page.evaluate(() => FF.G.charge === 0 && document.querySelector('.power-value').textContent === '0%');
    assert.deepEqual(reset, { steered: true, centered: true, charging: true, canceled: true, disconnected: true });
    await page.evaluate(() => { FF.key('Space'); FF.G.charge = 0.8; FF.key('Space', 'keyup'); });
    assert.deepEqual(await edge(0, true), ['ragdoll', true, true]);
    assert.deepEqual(await edge(0, false), ['ragdoll', false, false]);

    const retry = await page.evaluate(() => {
      for (let i = 0; i < 4000 && !(FF.G.state === 'settle' && FF.G.endT > 0.4); i++) FF.advance(1/60, 60, false);
      const state = FF.G.state;
      FF.key('Space'); const queued = FF.G.reportPending;
      FF.key('KeyR'); FF.advance(1/60, 60, false);
      return [state, queued, FF.G.state, FF.G.reportPending, FF.run.score];
    });
    assert.deepEqual(retry, ['settle', true, 'aim', false, 0]);
    await quit();
    await click('[data-mode="career"]');
    await click('#startbtn');
    await page.evaluate(() => {
      FF.key('Space'); FF.G.charge = 0.8; FF.key('Space', 'keyup');
      for (let i = 0; i < 4000 && FF.G.state !== 'report'; i++) FF.advance(1/60, 60, false);
    });
    const report = await page.evaluate(() => [
      FF.G.state, document.documentElement.classList.contains('reduce-motion'),
      getComputedStyle(document.querySelector('.paper .reveal') || document.querySelector('.paper')).animationName,
    ]);
    assert.deepEqual(report, ['report', true, 'none']);
    // a contract short of three stars offers Retry first, with Next as a secondary button; at three stars Next leads.
    // The run is unseeded, so read the contract's best from the report rather than assume it fell short.
    const focus = await page.evaluate(() => {
      const best = Number(/Best: (\d)\/3/.exec(document.querySelector('#report .paper')?.innerText || '')?.[1] ?? 0);
      return { best, active: document.activeElement.id, isDefault: document.activeElement.hasAttribute('data-pad-default'), nextDefault: !!document.querySelector('#career-next[data-pad-default]') };
    });
    const retryFirst = focus.best < 3;
    assert.deepEqual([focus.active, focus.isDefault, focus.nextDefault], [retryFirst ? 'againbtn' : 'career-next', true, !retryFirst], `best ${focus.best}/3`);
    await click('#replaybtn');
    assert.equal(await page.evaluate(() => FF.UI.container().id), 'ff-replay');
    await edge(15, true); await edge(15, false);
    assert.equal(await page.evaluate(() => {
      const focused = document.activeElement;
      return focused.closest('.replay-actions') !== null && focused.id !== 'replay-play';
    }), true);
    await edge(1, true); await edge(1, false);
    assert.equal(await page.evaluate(() => FF.Replay.active), false);
    await click('#career-back');
    assert.deepEqual(await page.evaluate(() => [document.activeElement.dataset.contract, !!document.activeElement.closest('[inert]')]), ['first-day', false]);
    assert.deepEqual(errors, []);
    console.log('PASS Daily/Iron/Career tutorial ownership, controller disconnect and bail release, retry race, motion, replay navigation, Career Retry default and Career focus');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
