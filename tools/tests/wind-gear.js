// Acceptance test for 1.23: the crosswind and the Windbreaker.
// - On a windy Daily Drill the landing ring includes the wind's drift: predicted a second out, it is within 0.4 m
//   (across the wind) of where the chest comes down.
// - The Windbreaker is in the Gear Shop, and at level 2 the same launch drifts clearly less than with none.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const run = async (equipped) => {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(eq => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
        localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 }, skatepark: { medal: 'Gold', burden: 0 }, garage: { medal: 'Gold', burden: 0 } }));
        localStorage.setItem('ff-safety-gear-v1', JSON.stringify({ credits: 0, equipped: eq, kit: 'balanced' }));
      }, equipped);
      const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
      url.search = '?nointro&balanceSeed=wind-gear';
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
      const r = await page.evaluate(() => {
        document.querySelector('[data-mode=safety]').click(); FF.advance(0.05, 60, false);
        // force a windy drill at the Car Wash (the longest flight), whatever today's plan is
        document.querySelector('[data-course="carwash"]').click(); FF.Drill.begin(); Object.assign(FF.Drill.active, { course: 'carwash', stage: 'carwash', wind: 2.4, lane: 0 });
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        const shop = !!document.querySelector('[data-gear-card="windbreaker"]') || (FF.Gear.open(() => {}), !!document.querySelector('[data-gear-card="windbreaker"]'));
        document.querySelector('.gear-shop')?.closest('dialog')?.close();
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.3; FF.key('Space', 'keyup');
        let pred = null, landed = null;
        for (let i = 0; i < 2400 && ['rolling', 'ragdoll'].includes(FF.G.state); i++) {
          FF.advance(1 / 60, 60, false);
          if (FF.G.state === 'ragdoll' && FF.Aerial.airborne()) { if (!pred && FF.Aerial.landIn() < 1 && FF.Aerial.landing()) pred = FF.Aerial.landing(); }
          else if (pred && !landed && FF.G.state === 'ragdoll') { const c = FF.RB.chest.translation(); landed = [c.x, c.z]; }
        }
        return { shop, wind: FF.Wind.current(), resist: FF.Gear.windResist(), predX: pred?.[0], landX: landed?.[0] };
      });
      assert.deepEqual(errors, []);
      await page.close();
      return r;
    };
    const none = await run({});
    const jacket = await run({ windbreaker: 2 });
    console.log(JSON.stringify({ none, jacket }));
    assert.ok(none.shop, 'no Windbreaker card in the Gear Shop');
    assert.equal(none.wind, 2.4, 'the forced drill wind is not in play');
    assert.equal(none.resist, 1); assert.equal(jacket.resist, 0.4);
    for (const r of [none, jacket]) assert.ok(Math.abs(r.predX - r.landX) < 0.4, `the ring missed the landing by ${(r.predX - r.landX).toFixed(2)} m across the wind`);
    // +x wind: without the jacket the rider is carried further toward +x
    assert.ok(none.landX - jacket.landX > 0.2, `the Windbreaker barely changed the drift (${(none.landX - jacket.landX).toFixed(2)} m)`);
    console.log('PASS wind-gear');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
