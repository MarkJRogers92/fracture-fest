// Acceptance test for 1.38: each new ride has its own sounds.
// - The wagon, office chair and gurney play their own rolling loop while moving, and it stops at the report.
// - The first fall uses a wordless effort instead of a fixed ride-specific line.
// - A crash with the ride uses the ride's own hit when the crash is hard enough to sound.
// - The cart keeps the synth rattle only: no loop.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const starsFixture = n => JSON.stringify({ plaza: { best: 1, cleared: Array.from({ length: n }, (_, i) => 'fixture' + i) } });

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(fixture => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false, captions: true, banter: 'reports' }));
      localStorage.setItem('ff-course-records-v1', fixture);
    }, starsFixture(12));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=sounds');
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; FF.AU.init?.(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 52, null, { timeout: 60000 });
    for (const ride of ['wagon', 'chair', 'gurney', 'cart']) {
      await page.click('#ride-change'); await page.click(`[data-ride="${ride}"]`); await page.click('#venue-change'); await page.click('[data-course="plaza"]');
      const r = await page.evaluate(async () => {
        FF.SFX.recent.length = 0;
        document.getElementById('startbtn').click(); FF.advance(0.2, 30, false);
        FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.9; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
        let rolling = '', caption = '';
        for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 30, 30, false);
          rolling ||= FF.SFX.rolling();
          await new Promise(r => setTimeout(r, 0));   // let the audio clock tick so gains are scheduled
        }
        for (let i = 0; i < 20; i++) { FF.advance(1 / 30, 30, false); caption ||= document.getElementById('voice-caption').textContent; }
        for (let i = 0; i < 1500 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        FF.advance(1 / 30, 30, false);
        return { state: FF.G.state, rolling, caption, after: FF.SFX.rolling(), recent: [...FF.SFX.recent] };
      });
      console.log(ride, JSON.stringify({ ...r, recent: r.recent.join(' ') }));
      assert.equal(r.state, 'report');
      if (ride === 'cart') {
        assert.equal(r.rolling, '', 'the cart has no rolling loop');
        assert.ok(!r.recent.some(n => /^(roll|hit|vo)_(wagon|chair|gurney)$/.test(n)), 'the cart plays no ride sounds');
      } else {
        assert.equal(r.rolling, `roll_${ride}`, `${ride} rolls with its own loop`);
        assert.ok(r.recent.some(n => n.startsWith('effort_')), 'wordless rider effort');
        assert.ok(!r.recent.some(n => n.startsWith('vo_')), 'no stock complaint');
        assert.equal(r.caption, '', 'no subtitle for a wordless bail');
        assert.ok(!r.recent.includes('cart'), `${ride} never plays the cart's crash`);
      }
      assert.equal(r.after, '', 'the loop stops by the report');
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    }
    assert.deepEqual(errors, []);
    console.log('PASS ride-sounds');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
