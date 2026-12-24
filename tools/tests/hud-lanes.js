// The score label, the called shot, the captions and the flight card share one column. Each keeps its own place.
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
    await page.goto(url + '?nointro&balanceSeed=hud-lanes', {timeout: 180000});
    await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
    await page.evaluate(() => {
      FF.manualFrames = true;
      window.pick = (id, mode) => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('exit-run').click(); FF.advance(.05, 60, false); }
        document.querySelector(`[data-mode=${mode}]`).click();
        document.querySelector(`[data-course="${id}"]`).click();
        FF.advance(.1, 60, false);
        document.getElementById('startbtn').click();
      };
    });
    return page;
  }
  try {
    // One page at a time. Several at once starve each other while the software renderer compiles its shaders.
    for (const [name, options, mode = 'arcade'] of [['desktop', {viewport: {width: 1280, height: 720}}], ['phone', {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}],
      ['landscape', {viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true}], ['safety', {viewport: {width: 1280, height: 720}}, 'safety']]) {
      const hud = await open({motion: true}, options);
      const r = await hud.evaluate(mode => {
        const box = id => { const b = document.getElementById(id).getBoundingClientRect(); return {left: b.left, right: b.right, top: b.top, bottom: b.bottom, mid: (b.left + b.right) / 2}; };
        pick('plaza', mode);
        const chip = document.getElementById('called-chip'); chip.hidden = false; chip.textContent = 'ER requests · hands first · ×1.5';
        FF.advance(.1, 60, true);
        const points = box('scorelbl'), score = box('score'), called = box('called-chip');
        FF.key('Space'); FF.advance(.6, 60, false); FF.G.charge = .8; FF.key('Space', 'keyup');
        for (let i = 0; i < 900 && FF.G.state !== 'ragdoll'; i++) {
          if (FF.G.state === 'rolling' && FF.cart.translation().z > FF.course.lip - .7) { FF.key('Space'); FF.key('Space', 'keyup'); }
          FF.advance(1 / 60, 60, false);
        }
        FF.advance(.3, 60, true);
        const caption = document.getElementById('voice-caption');
        caption.hidden = false; caption.textContent = 'I came down here to contest a parking ticket.';
        FF.advance(.1, 60, true);
        return {points, score, called, card: document.getElementById('air-panel').hidden ? null : box('air-panel'), caption: box('voice-caption'), hint: document.getElementById('hint').classList.contains('fade-out') || !document.getElementById('hint').textContent ? null : box('hint')};
      }, mode);
      const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      if (mode === 'arcade') {
        assert.ok(Math.abs(r.points.mid - r.score.mid) < 3, `${name}: POINTS sits under the score (${r.points.mid} vs ${r.score.mid})`);
        assert.ok(r.called.top >= r.points.bottom - 1, name + ': the called shot has its own line');
      }
      assert.ok(r.card, name + ': the flight card is up');
      assert.ok(apart(r.caption, r.card), `${name}: the caption clears the flight card ${JSON.stringify(r)}`);
      assert.ok(!r.hint || apart(r.caption, r.hint), `${name}: the caption clears the hint ${JSON.stringify(r)}`);
      assert.ok(r.caption.top > 100, name + ': the caption stays in the lower part of the screen');
      await hud.context().close();
    }
    assert.deepEqual(errors, []);
    console.log('hud lanes ok');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
