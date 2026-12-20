// Real Arcade launches through the live camera, ER report and replay.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', volume: 0, motion: false }));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    const url = process.env.FF_TEST_URL || pathToFileURL(path.resolve(__dirname, '../../index.html')).href;
    await page.goto(url + '?nointro&balanceSeed=xray', { timeout: 150000 });
    await page.waitForFunction(() => window.FF && !FF.G.splash, null, { timeout: 150000 });
    assert.equal(await page.inputValue('#fracture-view'), 'cinematic');
    for (const mode of ['cinematic', 'standard', 'off', 'reduced']) {
      const result = await page.evaluate(mode => {
        FF.manualFrames = true;
        const el = id => document.getElementById(id);
        const set = (id, key, value) => {
          el(id)[key] = value;
          el(id).dispatchEvent(new Event('input', { bubbles: true }));
        };
        const step = () => FF.advance(1 / 60, 60, false);
        set('motion', 'checked', mode === 'reduced');
        set('fracture-view', 'value', mode === 'reduced' ? 'cinematic' : mode);
        el(FF.G.state === 'report' ? 'againbtn' : 'startbtn').click();
        FF.advance(.3, 60, false);
        FF.key('Space'); step(); FF.G.charge = .9; FF.key('Space', 'keyup');
        const cue = el('huckCue');
        let bailed = false, cut = false, scan = false, length = 0, label = '';
        for (let i = 0; i < 3600 && FF.G.state !== 'report'; i++) {
          step();
          if (!bailed && FF.G.state === 'rolling' && !cue.hidden && !cue.classList.contains('bail-soon')) {
            FF.key('Space'); step(); FF.key('Space', 'keyup'); bailed = true;
          }
          if (FF.G.xrayOn) {
            scan = true; cut ||= FF.G.cut?.t > 0;
            length = Math.max(length, FF.run.scan?.length ?? 0);
            label ||= el('scan-detail').textContent;
          }
        }
        if (!el('fracturebtn')) throw Error('No fracture replay in ' + FF.G.state);
        const worst = FF.run.injuries.filter(i => i.fracture).sort((a,b) => b.tier-a.tier || b.pts-a.pts)[0];
        const score = FF.run.score;
        el('fracturebtn').click();
        const [low, high] = FF.Replay.span;
        const title = el('replay-mode').textContent;
        FF.Replay.seek((low + high) / 2);
        const caption = el('replay-impact').textContent;
        el('replay-back').click();
        return { mode, scan, cut, length, label, title, caption, bone: worst.label,
          span: high - low, restored: FF.G.state === 'report' && FF.run.score === score && !FF.Replay.active };
      }, mode);
      console.log(result);
      assert.equal(result.scan, mode !== 'off');
      assert.equal(result.cut, mode === 'cinematic' || mode === 'standard');
      if (mode === 'cinematic') {
        assert.ok(result.label);
        assert.ok(result.length >= .8 && result.length <= 1.5);
      } else if (mode !== 'off') assert.equal(result.length, .75);
      assert.equal(result.title, 'Worst fracture · ' + result.bone);
      assert.ok(result.caption.includes(result.bone));
      assert.ok(result.span > 1 && result.span <= 3.001);
      assert.ok(result.restored);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
