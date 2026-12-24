// Exercise the shipped setup flow, all five Load moves and all four TV destinations.
const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 720 }, timezoneId: 'UTC' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', volume: 0 }));
      localStorage.setItem('ff-tutorial-v1', 'done');
      localStorage.setItem('ff-course-records-v1', JSON.stringify({ plaza: { best: 1,
        cleared: Array.from({ length: 12 }, (_, i) => 'fixture' + i) } }));
    });
    const url = pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html'));
    const setup = 'FFSET1:loading-dock:spring,barrel,wet';
    url.searchParams.set('nointro', '');
    url.searchParams.set('setup', setup);
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    const click = id => page.evaluate(id => document.getElementById(id).click(), id);
    const quit = async () => { await click('settingsbtn'); await click('exit-run'); };
    await page.evaluate(() => { FF.manualFrames = true; });
    assert.deepEqual(await page.evaluate(() => [FF.course.id, FF.Dressing.encode()]), ['loading-dock', setup]);
    await click('startbtn');
    await page.evaluate(() => FF.advance(.1, 60, false));
    // At tablet widths the HUD inherits pointer-events:none from the overlay.
    // Use a real pointer click so a tap falling through to the canvas fails.
    const toggle = page.locator('#dress-toggle');
    assert.ok(await toggle.isVisible());
    await toggle.click();
    assert.deepEqual(await page.evaluate(() => Object.values(FF.run.dress.layout)), ['spring', 'barrel', 'wet']);
    page.once('dialog', d => d.accept('FFSET1:plaza:barrel,spring,none'));
    await page.locator('[data-share="load"]').click();
    assert.deepEqual(await page.evaluate(() => [FF.G.state, FF.course.id, FF.run.dress.layout]),
      ['aim', 'plaza', { landing: 'barrel', floor: 'spring', bollards: 'none' }]);
    const lastSlot = page.locator('[data-slot="2"]');
    await lastSlot.click(); // focus the last slot
    await lastSlot.click(); // cycle to its first prop
    assert.equal(await page.evaluate(() => FF.run.dress.layout.bollards), 'mattress');
    await quit();
    console.log('Setup link, cross-course paste and active layout passed');

    await page.setViewportSize({ width: 844, height: 390 });
    for (const [ride, title] of Object.entries({
      cart: 'CART TORPEDO', wheelchair: 'WHEELIE TURBO', wagon: 'TILLER WHIP',
      chair: 'SWIVEL HELICOPTER', gurney: 'CRASH RAIL RAM',
    })) {
      const result = await page.evaluate(ride => {
        FF.chooseRide(ride);
        document.getElementById('startbtn').click();
        FF.advance(.25, 60, false);
        FF.key('Space'); FF.advance(.05, 60, false); FF.G.charge = .7; FF.key('Space', 'keyup');
        FF.key('ShiftLeft');
        const cue = document.getElementById('huckCue');
        let pressed = false;
        for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 60, 60, false);
          if (pressed || cue.hidden || cue.classList.contains('bail-soon')) continue;
          const top = cue.getBoundingClientRect().top;
          for (const id of ['scorelbl', 'called-chip', 'style-line', 'ghostline']) {
            const row = document.getElementById(id);
            if (!row.hidden && row.getBoundingClientRect().bottom > top) throw Error('Bail prompt covers ' + id);
          }
          if (ride === 'wagon') FF.key('ArrowRight');
          FF.key('Space'); FF.key('Space', 'keyup');
          // Release both controls before the queued bail reaches the lip.
          FF.key('ShiftLeft', 'keyup'); FF.key('ArrowRight', 'keyup');
          pressed = true;
        }
        const velocity = FF.RB.pelvis.linvel();
        const spin = Math.max(...Object.values(FF.RB).map(b => Math.abs(b.angvel().y)));
        return { ride: FF.Vehicles.current.id, title: FF.run.rideMove?.title, huck: !!FF.run.huck, vx: velocity.x, spin };
      }, ride);
      console.log(result);
      assert.equal(result.ride, ride);
      assert.equal(result.title, title);
      assert.ok(result.huck);
      if (ride === 'wagon') assert.ok(result.vx < -5, 'whip reinforces the rightward side bail');
      if (ride === 'chair') assert.ok(result.spin < 40, 'spin is shared across the body');
      await quit();
    }

    await page.setViewportSize({ width: 960, height: 720 });
    const dialogs = { party: 'party-night', studio: 'production', save: 'rk-brief' };
    const seen = new Set();
    for (let day = 14; day < 18; day++) {
      await page.clock.setFixedTime(new Date(Date.UTC(2026, 11, day, 12)));
      await page.evaluate(() => FF.refreshTitle());
      const pill = page.locator('#tonight-pill');
      assert.equal(await pill.isVisible(), false);
      const mode = await pill.getAttribute('data-show');
      seen.add(mode);
      await legacyMode(page, 'spotlight');
      if (mode === 'barn-wreck') {
        assert.deepEqual(await page.evaluate(() => [FF.G.state, FF.course.id, FF.Wreck.active, FF.run.spotlight]),
          ['aim', 'barn', true, mode]);
        await quit();
      } else {
        assert.equal(await page.locator('dialog[open]').getAttribute('id'), dialogs[mode]);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('dialog[open]'));
      }
    }
    assert.equal(seen.size, 4);
    assert.deepEqual(errors, []);
    console.log('All four rotating FF TV launches passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
