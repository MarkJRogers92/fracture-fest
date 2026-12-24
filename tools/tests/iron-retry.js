const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 } }));
    });
    await page.goto(pathToFileURL(resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=iron-retry');
    await page.waitForFunction(() => Boolean(window.FF), null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; });
    await legacyMode(page, 'safety');
    await legacyMode(page, 'iron');
    await page.locator('#ironbtn').click();

    // Finish through the real report code, with controlled results to avoid depending on a particular crash.
    const result = cleared => page.evaluate(cleared => {
      if (cleared) FF.G.furthestZ = FF.Safety.stage(FF.course.id).checkpoint;
      else FF.run.concussion = 3;
      FF.G.reportPending = true;
      FF.advance(1 / 30, 30, false);
    }, cleared);
    const state = () => page.evaluate(() => [FF.Iron.active, FF.Iron.health(), FF.course.id, FF.G.state]);
    const pressPad = button => page.evaluate(async button => {
      const getGamepads = navigator.getGamepads;
      const pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
      navigator.getGamepads = () => [pad];
      FF.manualFrames = false;
      try {
        pad.buttons[button].pressed = true;
        await new Promise(requestAnimationFrame);
        pad.buttons[button].pressed = false;
        await new Promise(requestAnimationFrame);
      } finally {
        FF.manualFrames = true;
        navigator.getGamepads = getGamepads;
      }
    }, button);

    // Advancing after a clean report must move to the next stage with the same health bar.
    await result(true);
    assert.equal(await page.locator('#ironnext').textContent(), 'Next stage');
    await page.keyboard.press('r');
    assert.deepEqual(await state(), [true, 100, 'loading-dock', 'aim']);

    for (const [name, retry] of [
      ['R', () => page.keyboard.press('r')],
      ['Space', () => page.keyboard.press('Space')],
      ['A', () => pressPad(0)],
      ['Y', () => pressPad(3)],
      ['New gauntlet', () => page.locator('#ironagain').click()],
    ]) {
      if ((await state())[2] === 'plaza') {
        await result(true);
        await page.locator('#ironnext').click();
      }
      for (let i = 0; i < 3 && (await state())[0]; i++) {
        await result(false);
        if ((await state())[0]) {
          assert.equal(await page.locator('#ironnext').textContent(), 'Go again');
          await page.locator('#ironnext').click();
        }
      }
      assert.deepEqual(await state(), [false, 0, 'loading-dock', 'report']);
      assert.equal(await page.locator('#againbtn').count(), 0, 'one restart action after a game over');
      await retry();
      assert.deepEqual(await state(), [true, 100, 'plaza', 'aim'], name);
    }
    assert.deepEqual(errors, []);
    console.log('PASS Iron Patient stage progression and game-over restart via R, Space, A, Y and click');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
