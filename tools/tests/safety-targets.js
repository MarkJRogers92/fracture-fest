// Acceptance test for Safety targets (1.34): what the aim and the meter show matches where each stage needs you to go.
// - On the crash-mat stages the meter's green band moves with the mat: a launch let go in the middle of the band
//   touches down on the mat, whichever lane it is in (the Final Sale Mall fountain included).
// - The Parkade's band is a soft launch, full right aim runs the dots into the EXIT lane, and a soft launch aimed
//   there with the brake held crosses the line with a medal.
// - Stages you ride to a line say "Line", not "Landing", on the dashboard.
// - On the Mercy Ramp, a brake held all the way down stops inside the drop-off box.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      const gold = { medal: 'Gold', burden: 0 };
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: gold, 'loading-dock': gold, skatepark: gold, garage: gold, carwash: gold }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=safety-targets';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; });

    // start a Safety run; returns the green band and the dashboard line
    const start = (course, ride = 'cart') => page.evaluate(([course, ride]) => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=safety]').click(); document.querySelector(`[data-ride=${ride}]`).click();
      document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      const meter = document.querySelector('#hint #meter');
      const lo = parseFloat(meter.style.getPropertyValue('--sweet')) / 100, w = parseFloat(meter.style.getPropertyValue('--sweet-w')) / 100;
      return { lo, hi: lo + w, dash: document.getElementById('safety-distance').textContent, hint: document.getElementById('hint').innerText };
    }, [course, ride]);

    // the green band lands you on the mat, in every lane
    // (the mall's two lanes sit either side of the fountain jet at the same distance, so its band stays put)
    for (const course of ['plaza', 'carwash', 'mall']) {
      const seen = new Map();
      for (const lane of course === 'mall' ? [-1, 1] : [-1, 0, 1]) {
        await start(course);
        const run = await page.evaluate(lane => {
          const m = FF.SafetyMat.place(lane), s = FF.course.start;
          const [lo, hi] = FF.SafetyMat.power();
          let land = null; const orig = FF.SafetyMat.landed;
          FF.SafetyMat.landed = (x, z) => { const r = orig(x, z); if (!land) land = r?.grade ?? 'none'; return r; };
          FF.G.aimYaw = Math.max(-0.32, Math.min(0.32, Math.atan2(m.x - s.x, m.z - s.z)));
          FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = (lo + hi) / 2; FF.key('Space', 'keyup');
          for (let i = 0; i < 1200 && !land && FF.G.state !== 'report'; i++) FF.advance(1 / 60, 60, false);
          for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          FF.SafetyMat.landed = orig;
          return { lo: +lo.toFixed(2), hi: +hi.toFixed(2), land };
        }, lane);
        console.log(course, lane, JSON.stringify(run));
        assert.ok(['bull', 'mat'].includes(run.land), `${course} lane ${lane}: a launch in the green band missed the mat (${run.land})`);
        seen.set(lane, run.lo);
      }
      if (course !== 'mall') assert.ok(seen.get(1) - seen.get(-1) > 0.25, `${course}: the green band does not move with the mat (${[...seen.values()]})`);
    }

    // the Parkade: a soft band, aim into EXIT, and the line says Line
    const garage = await start('garage');
    console.log('garage', JSON.stringify(garage));
    assert.ok(garage.lo < 0.15 && garage.hi <= 0.35, `the Parkade band is not a soft launch (${garage.lo}-${garage.hi})`);
    assert.match(garage.dash, /^Line \d+ m$/);
    assert.match(garage.hint, /Aim right until the dots run into EXIT/);
    const ride = await page.evaluate(() => {
      FF.key('ArrowRight'); FF.advance(1.2, 60, false); FF.key('ArrowRight', 'keyup');
      const aim = FF.G.aimYaw;
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.2; FF.key('Space', 'keyup');
      let laneX = null;
      for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) {
        FF.advance(1 / 60, 60, false);
        const p = FF.cart.translation();
        if (laneX == null && p.z > -6) laneX = p.x;
        if (p.z > -6 && !FF.G.keys.ShiftLeft) FF.key('ShiftLeft');
      }
      FF.key('ShiftLeft', 'keyup');
      return { aim, laneX, trial: document.querySelector('#report .safety-trial')?.innerText.replace(/\s+/g, ' ') };
    });
    console.log('garage ride', JSON.stringify(ride));
    assert.ok(ride.aim < -0.4, `full right aim stops short of EXIT (${ride.aim})`);
    assert.ok(ride.laneX < -4.5 && ride.laneX > -7.5, `full right aim does not reach the middle of the EXIT lane (${ride.laneX})`);
    assert.match(ride.trial, /(Gold|Silver) medal/i, `a soft, braked EXIT run did not medal: ${ride.trial}`);

    // ride stages say Line; mat stages keep Landing
    const park = await start('skatepark');
    assert.match(park.dash, /^Line \d+ m$/);
    assert.match(park.hint, /Get your rider over the green line/);
    const dock = await start('loading-dock');
    assert.match(dock.dash, /^Landing \d+ m$/);

    // Mercy Ramp: hold the brake all the way and stop in the box
    await start('ramp', 'wheelchair');
    const ramp = await page.evaluate(() => {
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.5; FF.key('Space', 'keyup');
      FF.key('ShiftLeft');
      for (let i = 0; i < 3000 && FF.G.state !== 'report'; i++) FF.advance(1 / 60, 60, false);
      FF.key('ShiftLeft', 'keyup');
      return { z: FF.cart.translation().z, trial: document.querySelector('#report .safety-trial')?.innerText.replace(/\s+/g, ' ') };
    });
    console.log('ramp', JSON.stringify(ramp));
    assert.ok(ramp.z > 31.6 && ramp.z < 38, `a held brake did not stop in the drop-off box (z ${ramp.z.toFixed(2)})`);
    assert.match(ramp.trial, /Line Crossed/);

    assert.deepEqual(errors, []);
    console.log('PASS safety-targets');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
