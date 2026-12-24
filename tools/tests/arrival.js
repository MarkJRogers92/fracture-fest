// The arrival shot: plays once per course, never gets in the way of a run, and stays off with reduced motion.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href;
(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const errors = [];
  async function open(settings = {}, options = {viewport: {width: 1280, height: 720}}) {
    const context = await browser.newContext(options), page = await context.newPage();
    page.setDefaultTimeout(180000);
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(settings => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality: 'performance', rider: 'classic', ...settings}));
      localStorage.setItem('ff-tutorial-v1', 'done');
    }, settings);
    await page.goto(url + '?nointro&balanceSeed=arrival', {timeout: 180000});
    await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
    await page.evaluate(() => {
      FF.manualFrames = true;
      window.pick = id => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('exit-run').click(); FF.advance(.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click();
        document.querySelector(`[data-course="${id}"]`).click();
        FF.advance(.1, 60, false);
        document.getElementById('startbtn').click();
      };
      window.gap = () => FF.camera.position.distanceTo(FF.RV.chest.g.position);
    });
    return page;
  }
  try {
    // One page at a time. Several at once starve each other while the software renderer compiles its shaders.
    const run = async () => {
      const page = await open({}, {viewport: {width: 640, height: 360}});
      const first = await page.evaluate(() => {
        pick('plaza'); FF.advance(1 / 60, 60, true);
        const out = {active: FF.Arrival.active, state: FF.G.state, far: gap(), hint: !document.getElementById('hint').classList.contains('fade-out')};
        FF.advance(2.8, 60, false); FF.advance(1 / 60, 60, true);
        return {...out, done: !FF.Arrival.active, near: gap()};
      });
      assert.ok(first.active && first.state === 'aim' && first.hint, 'The shot plays over a run that is already live');
      assert.ok(first.far > first.near + 6, `It starts well away from the cart: ${first.far} then ${first.near}`);
      assert.ok(first.done && first.near < 12, 'It ends at the normal view');

      const again = await page.evaluate(() => {
        FF.key('KeyR'); FF.key('KeyR', 'keyup'); FF.advance(1 / 60, 60, true);
        const retry = FF.Arrival.active; return {retry, near: gap()};
      });
      assert.ok(!again.retry && again.near < 12, 'A retry starts at the cart');

      await page.evaluate(() => { pick('barn'); FF.advance(.24, 60, true); });
      assert.equal(await page.evaluate(() => FF.Arrival.active), true, 'A new course gets its own shot');
      await page.keyboard.down('Space');
      const held = await page.evaluate(() => { FF.advance(.3, 60, true); return {active: FF.Arrival.active, charging: FF.G.charging, near: gap()}; });
      await page.keyboard.up('Space');
      const away = await page.evaluate(() => { FF.advance(.1, 60, true); return FF.G.state; });
      assert.ok(!held.active && held.charging && held.near < 12, 'The key that skips the shot also charges the push: ' + JSON.stringify(held));

      // A light push on the right stick, too small to count as a skip on its own, still turns the view behind the cart.
      const turned = await page.evaluate(async () => {
        const pad = {mapping: 'standard', buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), axes: [0, 0, 0, 0]};
        navigator.getGamepads = () => [pad];
        const frames = async n => { FF.manualFrames = false; for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r)); FF.manualFrames = true; };
        pick('garage'); FF.advance(.2, 60, true);
        const active = FF.Arrival.active;
        pad.axes[2] = .35; await frames(3); pad.axes[2] = 0; await frames(1);
        const chest = FF.RB.chest.translation();
        return {active, after: FF.Arrival.active, behind: FF.camera.position.z < chest.z, yaw: FF.G.cam.manualView?.yaw};
      });
      assert.ok(turned.active && !turned.after && turned.behind && Math.abs(turned.yaw) > 2, 'The stick turns the view from behind the cart: ' + JSON.stringify(turned));
      assert.equal(away, 'rolling');

      // every course: the flight never passes through anything solid, and always lands on the normal view
      await page.context().close();
    };
    const everywhere = async () => {
      const each = await open({}, {viewport: {width: 640, height: 360}});
      const ids = await each.evaluate(() => [...new Set([...document.querySelectorAll('[data-course]')].map(el => el.dataset.course))]);
      const flights = {};
      for (const id of ids) flights[id] = await each.evaluate(id => {
        pick(id); FF.advance(1 / 60, 60, false);
        const out = {active: FF.Arrival.active, far: gap()};
        // how close the lens comes to anything solid on the way
        let room = Infinity;
        const lens = () => {
          const eye = FF.camera.position;
          FF.world.forEachCollider(c => {
            if (c.isSensor()) return;
            const at = c.projectPoint(eye, true)?.point; if (at) room = Math.min(room, Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z));
          });
        };
        for (let i = 0; i < 56; i++) { if (FF.Arrival.active) lens(); FF.advance(1 / 20, 20, false); }
        return {...out, room, near: gap(), ended: !FF.Arrival.active, state: FF.G.state};
      }, id);
      await each.context().close();
      assert.ok(Object.keys(flights).length > 20);
      console.log(Object.entries(flights).map(([id, f]) => `${id} ${f.active ? f.far.toFixed(0) + 'm, ' + f.room.toFixed(1) + ' clear' : 'none'}`).join(', '));
      for (const [id, f] of Object.entries(flights)) assert.ok(f.ended && f.state === 'aim' && f.near < 14 && !(f.active && f.room < .3), id + ' ' + JSON.stringify(f));
      assert.ok(Object.values(flights).filter(f => f.active).length > 20, 'Nearly every course has a clear flight');
    };
    const reduced = async () => {
      const still = await open({motion: true}, {viewport: {width: 640, height: 360}});
      assert.equal(await still.evaluate(() => { pick('plaza'); FF.advance(1 / 60, 60, true); return FF.Arrival.active; }), false, 'Reduced motion keeps the camera at the cart');
      await still.context().close();
    };
    for (const part of [run, everywhere, reduced]) await part();
    assert.deepEqual(errors, []);
    console.log('arrival ok');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
