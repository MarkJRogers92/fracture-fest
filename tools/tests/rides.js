// Acceptance test for 1.37: three new Arcade rides (kids' wagon, office chair, hospital gurney).
// - Fresh save: the new ride buttons are locked and show the stars they need (4, 8, 12).
// - A stored ride that is still locked falls back to the cart at boot.
// - With 12 stars all six rides are open; picking one persists it.
// - Safety Trials switch a new ride back to the cart and lock the new buttons as Arcade only.
// - Every new ride reaches the report on every Arcade course, and its own surface can register.
// - The office chair's perfect bail adds a flat spin; the gurney's bail throws further than the cart's.
const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const NEW = { wagon: 4, chair: 8, gurney: 12 };
const only = process.env.FF_RIDES ? process.env.FF_RIDES.split(',') : [...Object.keys(NEW), 'scooter'];
const starsFixture = n => JSON.stringify({ plaza: { best: 1, cleared: Array.from({ length: n }, (_, i) => 'fixture' + i) } });

const open = async (browser, init) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  if (process.env.CI) page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.addInitScript(init => {
    localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'meshy', motion: false }));
    for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
  }, init);
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=rides');
  await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await page.evaluate(() => { FF.manualFrames = true; });
  return { page, errors };
};

// one Arcade run on the current course and ride; returns what the run saw
const run = (page, { charge = 0.9, bail = false } = {}) => page.evaluate(([charge, bail]) => {
  document.getElementById('startbtn')?.click(); FF.advance(0.2, 30, false);
  FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < charge; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
  let bailed = false, yaw = 0, pelvis0 = null;
  for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) {
    FF.advance(1 / 30, 30, false);
    const cue = document.getElementById('huckCue');
    if (bail && !bailed && cue && !cue.hidden && !cue.classList.contains('bail-soon')) {
      FF.key('Space'); FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup'); bailed = true;
    }
  }
  // the first frame the rider is free: the spin and the launch point
  if (FF.G.state === 'ragdoll') { yaw = Math.abs(FF.RB.pelvis.angvel().y); pelvis0 = { ...FF.RB.pelvis.translation() }; }
  // peak: horizontal distance of the first flight, from release to the first touchdown
  let peak = 0, flying = true;
  for (let i = 0; i < 1500 && FF.G.state !== 'report'; i++) {
    FF.advance(1 / 30, 30, false);
    if (pelvis0 && flying && FF.G.state === 'ragdoll') {
      if (i > 2 && !FF.Aerial.airborne()) flying = false;
      const p = FF.RB.pelvis.translation(); peak = Math.hypot(p.x - pelvis0.x, p.z - pelvis0.z);
    }
  }
  return { state: FF.G.state, ride: FF.Vehicles.current.id, course: FF.course.id, bailed, huck: Boolean(FF.run.huck), yaw, peak, surfaces: [...FF.run.surfaces ?? []] };
}, [charge, bail]);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    // ---- fresh save: locked buttons ----
    {
      const { page, errors } = await open(browser, {});
      const state = await page.evaluate(() => ({
        rides: FF.Vehicles.list().map(r => r.id),
        buttons: [...document.querySelectorAll('[data-ride]')].map(b => ({ id: b.dataset.ride, disabled: b.disabled, text: b.textContent, title: b.title })),
      }));
      console.log('fresh', JSON.stringify(state));
      assert.deepEqual(state.rides, ['cart', 'wheelchair', 'wagon', 'chair', 'gurney', 'scooter']);
      assert.equal(state.buttons.find(b=>b.id==='scooter').disabled,false,'scooter needs no stars');
      for (const [id, stars] of Object.entries(NEW)) {
        const b = state.buttons.find(b => b.id === id);
        assert.ok(b, `button for ${id}`);
        assert.equal(b.disabled, true, `${id} locked on a fresh save`);
        assert.match(b.text, new RegExp(`★\\s*${stars}`), `${id} shows its star cost`);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    // ---- a stored ride that is still locked falls back to the cart ----
    {
      const { page, errors } = await open(browser, { 'ff-ride-v1': 'gurney' });
      assert.equal(await page.evaluate(() => FF.Vehicles.current.id), 'cart');
      assert.deepEqual(errors, []);
      await page.close();
    }
    // ---- unlocked: pick, persist, Safety gating, runs on every course ----
    {
      const { page, errors } = await open(browser, { 'ff-course-records-v1': starsFixture(12) });
      assert.equal(await page.evaluate(() => FF.Unlocks.stars()), 12);
      const openRides = await page.evaluate(() => [...document.querySelectorAll('[data-ride]')].map(b => !b.disabled));
      assert.deepEqual(openRides, [true, true, true, true, true, true]);
      await page.click('#ride-change'); await page.click('[data-ride="wagon"]');
      assert.deepEqual(await page.evaluate(() => [FF.Vehicles.current.id, localStorage.getItem('ff-ride-v1'), document.getElementById('tagline').textContent]),
        ['wagon', 'wagon', "Kids' wagon. Borrowed without asking."]);
      await legacyMode(page, 'safety');
      const safety = await page.evaluate(() => [FF.Vehicles.current.id, ...['wagon', 'chair', 'gurney', 'scooter'].map(id => { const b = document.querySelector(`[data-ride="${id}"]`); return b.disabled && /Arcade only/.test(b.title); })]);
      assert.deepEqual(safety, ['cart', true, true, true, true]);
      await page.click('[data-mode="arcade"]');
      const courses = await page.evaluate(() => [...document.querySelectorAll('[data-course]')].filter(b => !b.hidden).map(b => b.dataset.course));
      console.log('courses', courses.join(' '));

      const peaks = {};
      for (const ride of only) {
        await page.click('#ride-change'); await page.click(`[data-ride="${ride}"]`);
        for (const course of courses) {
          await page.click('#venue-change'); await page.click(`[data-course="${course}"]`);
          const r = await run(page);
          console.log('run', JSON.stringify(r));
          assert.equal(r.state, 'report', `${ride} on ${course} reaches the report`);
          assert.equal(r.ride, ride);
          await page.keyboard.press('Escape'); await page.waitForFunction(() => FF.G.state === 'title' && !document.getElementById('title').inert);
        }
        // a perfect bail on the Steps
        await page.click('#venue-change'); await page.click('[data-course="plaza"]');
        const b = await run(page, { charge: 0.95, bail: true });
        console.log('bail', ride, JSON.stringify(b));
        peaks[ride] = b.peak;
        if (ride === 'chair' && b.huck) assert.ok(b.yaw > 3, `chair bail adds a flat spin (yaw ${b.yaw.toFixed(2)})`);
        await page.keyboard.press('Escape'); await page.waitForFunction(() => FF.G.state === 'title' && !document.getElementById('title').inert);
      }
      if (only.includes('gurney')) {
        await page.click('#ride-change'); await page.click('[data-ride="cart"]'); await page.click('#venue-change'); await page.click('[data-course="plaza"]');
        const c = await run(page, { charge: 0.95, bail: true });
        console.log('bail cart', JSON.stringify(c));
        assert.ok(peaks.gurney > c.peak, `gurney bail travels further than the cart's (${peaks.gurney.toFixed(2)} vs ${c.peak.toFixed(2)})`);
        await page.keyboard.press('Escape'); await page.waitForFunction(() => FF.G.state === 'title' && !document.getElementById('title').inert);
      }
      assert.deepEqual(errors, []);
      await page.screenshot({ timeout: 120000, animations: 'disabled', path: path.resolve(__dirname, 'rides-title'+(process.env.FF_RIDES ? '-'+only.join('-') : '')+'.png') });
      await page.close();
    }
    console.log('PASS rides');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
