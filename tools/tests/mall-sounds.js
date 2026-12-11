// Acceptance test for 1.52: the Final Sale Mall sounds like a mall.
// - On the mall a quiet background loop plays (escalator hum, distant shoppers), from the title onwards; it goes when
//   you pick another course, which plays its own (1.53).
// - Every so often the mall's speakers chime, on the mall only.
// - Breaking glass plays the recorded shatter, and a fountain splash plays the recorded splash.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'))).href + '?nointro&balanceSeed=mall-sounds');
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; FF.AU.init?.(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 48, null, { timeout: 60000 });

    const r = await page.evaluate(() => {
      const out = {};
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.5, 60, false);
      out.plazaBed = FF.SFX.bedPlaying();
      FF.SFX.recent.length = 0;
      document.querySelector('[data-course="mall"]').click(); FF.advance(0.5, 60, false);
      out.titleBed = FF.SFX.bedPlaying();
      // the speakers: at least one chime in a minute and a half, but not every few seconds
      FF.advance(90, 30, false);
      out.chimes = FF.SFX.recent.filter(n => n === 'mall_chime').length;
      // glass and water
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      out.runBed = FF.SFX.bedPlaying();
      FF.SFX.recent.length = 0;
      const key = FF.Glass.panes.find(k => k.startsWith('esc-L')), pane = FF.Glass.info(key);
      FF.Glass.break(key, { x: pane.x, y: pane.y, z: pane.z }, { x: -6, y: 0, z: 0 });
      FF.Mall.splash({ x: FF.MALL.FOUNTAIN.x + 1, z: FF.MALL.FOUNTAIN.z }, 7);
      out.hits = [...FF.SFX.recent];
      // leaving the mall stops the loop and the chimes
      for (let i = 0; i < 6 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="plaza"]').click(); FF.advance(0.5, 60, false);
      out.backBed = FF.SFX.bedPlaying();
      FF.SFX.recent.length = 0; FF.advance(90, 30, false);
      out.plazaChimes = FF.SFX.recent.filter(n => n === 'mall_chime').length;
      return out;
    });
    console.log(JSON.stringify(r));
    assert.equal(r.plazaBed, 'amb_plaza', `the plaza plays "${r.plazaBed}" rather than its own loop`);
    assert.equal(r.titleBed, 'mall_amb', 'no mall background loop on the title');
    assert.equal(r.runBed, 'mall_amb', 'no mall background loop during the run');
    assert.ok(r.chimes >= 1 && r.chimes <= 4, `the speakers chimed ${r.chimes} times in 90 s`);
    assert.ok(r.hits.includes('glass'), `no recorded shatter for broken glass (${r.hits})`);
    assert.ok(r.hits.includes('splash'), `no recorded splash in the fountain (${r.hits})`);
    assert.equal(r.backBed, 'amb_plaza', `back on the plaza the loop is "${r.backBed}": the mall loop kept playing`);
    assert.equal(r.plazaChimes, 0, 'the mall speakers chimed on the plaza');
    assert.deepEqual(errors, []);
    console.log('mall-sounds: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
