// Exercise the optional challenges with actual cart physics, player input and medal grading.
const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', motion: true, rider: 'classic' }));
      const entry = { medal: 'Gold', burden: 0 };
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: entry, 'loading-dock': entry, skatepark: entry, garage: entry, carwash: entry }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=wayfinding';
    await page.goto(url.href, { timeout: 180000 });
    await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    await page.evaluate(() => { FF.manualFrames = true; });
    assert.equal(await page.isVisible('#ts-open'), false);
    await legacyMode(page, 'safety');
    const bounds = await page.evaluate(() => [...document.querySelectorAll('#title .menu-actions button:not([hidden])')].map(el => {
      const { top, bottom, left, right } = el.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth;
    }));
    assert.equal(bounds.length, 4);
    await legacyMode(page, 'skill');
    assert.ok(await page.isVisible('#skill-start'));
    await page.click('#mode-brief [data-back]');
    assert.equal(await page.isVisible('#mode-drawer'), false);
    assert.ok(bounds.every(Boolean));
    const ride = async (id, mode = 'timed') => page.evaluate(({ id, mode }) => {
      const { key, G } = FF, click = q => document.querySelector(q).click();
      if (mode === 'retry') click('#againbtn');
      else {
        if (G.state === 'report') click('#coursesbtn');
        click('[data-ride=' + (id === 'ramp' ? 'wheelchair' : 'cart') + ']');
        click('[data-course=' + id + ']');
        click(mode === 'ordinary' ? '#startbtn' : '#ts-open');
      }
      FF.advance(0.12, 60, false);
      if (G.state !== 'aim') throw new Error('No aim screen on ' + id);
      let power = id === 'garage' ? 0.18 : id === 'skatepark' ? 0.72 : 0.6;
      if (id === 'skatepark') {
        const [lo, hi] = FF.Safety.stage(id).power;
        if (Math.abs((lo + hi) / 2 - power) > 1e-8) throw Error('Bowl test must aim for the recommended midpoint');
      }
      if (id === 'garage') G.aimYaw = -0.42;
      if (FF.SafetyMat.current) {
        const m = FF.SafetyMat.place(id === 'mall' ? 1 : 0, 'badge-' + id), s = FF.course.start;
        G.aimYaw = Math.atan2(m.x - s.x, m.z - s.z);
        const [lo, hi] = FF.SafetyMat.power();
        power = (lo + hi) / 2 + (id === 'carwash' ? 0.02 : 0);
      }
      key('Space'); FF.advance(1 / 60, 60, false); G.charge = power; key('Space', 'keyup');
      let held = false, braced = false, tip = false;
      const cues = new Set();
      for (let frame = 0; frame < 1900 && G.state !== 'report'; frame++) {
        const z = FF.cart.translation().z, air = G.state === 'ragdoll' && FF.Aerial.airborne();
        const braking = id === 'garage' ? mode === 'early' || mode === 'ordinary' || z >= -9 :
          id === 'ramp' && (mode === 'early' || z < 9 || z >= 16);
        if (held !== braking) key('ShiftLeft', braking ? 'keydown' : 'keyup');
        held = braking;
        if (!braced && air && FF.SafetyMat.current && FF.Aerial.landIn() < 0.2) { key('Space'); braced = true; }
        if (id === 'plaza' && air && !tip) { key('ArrowDown'); tip = true; }
        if (tip && FF.run.skillTrial.tip > 0.16) key('ArrowDown', 'keyup');
        const call = document.querySelector('#ts-call')?.textContent;
        if (call) cues.add(call);
        FF.advance(1 / 60, 60, false);
      }
      key('ShiftLeft', 'keyup'); key('Space', 'keyup'); key('ArrowDown', 'keyup');
      const s = FF.run.skillTrial;
      return {
        state: G.state, medal: FF.Safety.assess(id, FF.run, G.furthestZ).medal,
        mask: s?.mask, credits: s?.summary?.credits, badges: FF.TrialSkills.records()[id],
        coach: s?.summary?.coach, cues: [...cues], report: document.querySelector('#ts-result')?.textContent,
      };
    }, { id, mode });
    const ordinary = await ride('garage', 'ordinary');
    assert.ok(ordinary.medal);
    assert.equal(ordinary.mask, undefined);
    assert.equal(ordinary.report, undefined);
    assert.equal(ordinary.badges, 0);
    const early = await ride('garage', 'early');
    assert.ok(early.medal);
    assert.equal(early.mask, 6);
    assert.equal(early.credits, 10);
    assert.match(early.coach, /wait/i);
    const clean = await ride('garage', 'retry');
    assert.ok(clean.cues.includes('Brake now'));
    assert.equal(clean.badges, 15);
    assert.equal(clean.credits, 15);
    assert.match(clean.report, /First sweep/);
    assert.equal((await ride('garage', 'retry')).credits, 0);
    assert.equal((await ride('ramp', 'early')).mask & 3, 0);
    for (const id of ['ramp', 'skatepark', 'plaza', 'loading-dock', 'carwash', 'mall']) {
      const a = await ride(id);
      console.log(id, a.medal, a.mask, a.badges, a.coach);
      assert.equal(a.state, 'report');
      if (id === 'ramp') {
        assert.ok(a.cues.includes('Release now') && a.cues.includes('Brake now'));
      }
      assert.equal(a.badges, 15, id + ' did not earn all three badges');
    }
    assert.deepEqual(errors, []);
    console.log('PASS trial-skills');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
