// Course preview controls, reduced motion, live launch meter and replay particles.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=scout', { timeout: 180000 });
    await page.waitForFunction(() => !!window.FF, null, { timeout: 180000 });
    await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; });
    const select = id => page.evaluate(id => {
      const button = document.querySelector('[data-course="' + id + '"]');
      if (id === 'ramp') FF.chooseRide('wheelchair');
      document.getElementById('venue-change').click();
      if (button.hidden || button.disabled || !button.getClientRects().length) throw Error('Unavailable venue '+id);
      button.click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click();
      FF.advance(.1, 60, false);
      document.getElementById('settingsbtn').click();
      if (!document.getElementById('pm-scout').getClientRects().length) throw Error('Course preview unavailable');
      document.getElementById('pm-scout').click();
      return [FF.course.id, !!button.querySelector('svg.venue'), document.getElementById('scout').open];
    }, id);
    const courses = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp', 'airport', 'bowling', 'barn', 'trampoline', 'furniture', 'splash', 'midway', 'putt', 'royal', 'cinema', 'picnic', 'mall'];
    for (const id of courses) {
      assert.deepEqual(await select(id), [id, true, true]);
      const pose = () => page.evaluate(() => [FF.G.simT, ...FF.camera.position.toArray(), ...FF.camera.quaternion.toArray(), FF.camera.fov]);
      const paused = await pose();
      const frames = await page.evaluate(() => {
        const rows = [];
        for (let i = 0; i < 4; i++) {
          FF.advance(0.05, 60, false);
          const before = FF.camera.position.clone();
          FF.advance(0.3, 60, false);
          const btn = document.getElementById('scout-next');
          rows.push({ name: document.getElementById('scout-name').textContent, pos: before.toArray(),
            still: before.equals(FF.camera.position), state: FF.G.state, bottom: btn.getBoundingClientRect().bottom });
          btn.click();
        }
        return rows;
      });
      assert.equal(new Set(frames.map(f => f.name)).size, 3);
      assert.equal(new Set(frames.map(f => f.pos.join())).size, 3);
      assert.deepEqual(frames[0], frames[3]);
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('pause')).visibility), 'hidden');
      assert.ok(frames.every(f => f.pos.every(Number.isFinite) && f.still && f.state === 'aim' && f.bottom <= 420));
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.textContent('#scout-name'), frames[0].name);
      await page.keyboard.press('Escape');
      assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.getElementById('pause').open, document.getElementById('scout').open]), ['pm-scout', true, false]);
      assert.deepEqual(await pose(), paused, 'Scout must restore the paused camera and leave the clock alone');
      await page.click('#exit-run');
    }
    console.log(courses.length * 3, 'views, wraparound, static camera, focus and Escape passed');
    await page.evaluate(() => {
      FF.chooseRide('cart');
      document.querySelector('[data-mode="safety"]').click();
      document.getElementById('venue-change').click();
      document.querySelector('[data-course="plaza"]').click();
      document.getElementById('startbtn').click();
      FF.advance(.1, 60, false);
      document.getElementById('settingsbtn').click();
      if (!document.getElementById('pm-scout').getClientRects().length) throw Error('Course preview unavailable');
      document.getElementById('pm-scout').click();
    });
    assert.match(await page.textContent('#scout-tip'), /beacon/);
    // Poll through the normal animation loop, with one button held per frame.
    const pad = await page.evaluate(async () => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      navigator.getGamepads = () => [{ mapping: 'standard', buttons, axes: [0, 0, 0, 0] }];
      const name = () => document.getElementById('scout-name').textContent;
      const names = [name()], positions = [];
      FF.manualFrames = false;
      for (const key of [5, 4, 1]) {
        buttons[key].pressed = true;
        await new Promise(resolve => requestAnimationFrame(resolve));
        buttons[key].pressed = false;
        names.push(name()); positions.push(FF.camera.position.toArray());
      }
      FF.manualFrames = true;
      delete navigator.getGamepads;
      return { names, positions, state: FF.G.state, open: document.getElementById('scout').open };
    });
    assert.notEqual(pad.names[0], pad.names[1]);
    assert.notDeepEqual(pad.positions[0], pad.positions[1], 'the live animation loop must render different scout cameras');
    assert.equal(pad.names[2], pad.names[0]);
    assert.equal(pad.open, false);
    assert.equal(pad.state, 'aim');
    await page.click('#exit-run');
    console.log('Standard gamepad shoulder buttons and B passed');
    await page.evaluate(() => document.querySelector('[data-mode="arcade"]').click());
    await select('mall');
    const result = await page.evaluate(() => {
      const click = id => document.getElementById(id).click();
      click('scout-play');
      const state = FF.G.state;
      FF.key('Space'); FF.advance(0.5, 60, false);
      const value = document.querySelector('.power-value').textContent, power = FF.G.charge;
      FF.key('Space', 'keyup'); FF.advance(0.5, 60, false);
      // Scout during a moving run as well. The preview must not spend distance, time or points.
      const snapshot = () => [FF.G.state, FF.G.simT, FF.run.score, FF.cart.translation().z,
        ...FF.camera.position.toArray(), ...FF.camera.quaternion.toArray(), FF.camera.fov];
      const moving = snapshot();
      click('settingsbtn'); click('pm-scout'); click('scout-next');
      FF.advance(1, 60, false);
      click('scout-play');
      const resumed = snapshot();
      FF.Glass.break('esc-L0', null, { x: -5, y: 0, z: 0 });
      FF.Mall.splash({ x: 1, z: 11 }, 6);
      for (let i = 0; i < 1400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      click('replaybtn'); click('replay-full');
      const probe = t => {
        FF.Replay.seek(t);
        return [FF.Glass.sprayCount, FF.Mall.ripple.value.z, FF.Replay.sim];
      };
      const wet = probe(0.75), start = probe(0), again = probe(0.75);
      click('replay-back');
      return { state, value, power, moving, resumed, wet, start, again, end: FF.G.state };
    });
    assert.equal(result.state, 'aim');
    assert.equal(result.moving[0], 'rolling');
    assert.deepEqual(result.resumed, result.moving, 'Resume restores the moving run exactly');
    assert.equal(result.value, Math.round(result.power * 100) + '%');
    assert.ok(result.wet[0] > 0 && result.wet[1] > 0 && result.wet[1] < 0.4, JSON.stringify(result));
    assert.equal(result.start[0], 0); assert.ok(result.start[1] < 0);
    assert.deepEqual(result.again, result.wet);
    assert.equal(result.end, 'report');
    assert.deepEqual(errors, []);
    console.log('Safety tips, launch and reversible mall effects passed', result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
