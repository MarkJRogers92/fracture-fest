// Exercise the shipped scoring path, with a new profile and no balanceSeed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    let baseline;
    for (const hz of [60, 30, 120, 144]) {
      const page = await browser.newPage({ viewport: {width: 800, height: 480} });
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic', motion:false }));
        localStorage.setItem('ff-tutorial-v1','done');
      });
      await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro', {timeout: 120000});
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, {timeout:120000});
      const result = await page.evaluate(hz => {
        FF.manualFrames = true;
        document.querySelector('[data-mode=arcade]').click();
        document.getElementById('startbtn').click();
        FF.advance(1, hz, false);
        FF.key('Space');
        FF.advance(.5, hz, false);
        const charge = FF.G.charge;
        FF.key('Space','keyup');
        const cue = document.getElementById('huckCue');
        let bailed = false;
        for (let i = 0; i < 60 * hz && FF.G.state !== 'report'; i++) {
          FF.advance(1/hz,hz,false);
          if (!bailed && FF.G.state === 'rolling' && !cue.hidden && !cue.classList.contains('bail-soon')) {
            FF.key('Space'); FF.key('Space','keyup'); bailed = true;
          }
        }
        return { state:FF.G.state, charge, bailed, huck:!!FF.run.huck, score:FF.run.score,
          injuries:FF.run.injuries.map(i => [i.part,i.tier]), surfaces:[...FF.run.surfaces] };
      }, hz);
      console.log(hz+' Hz', JSON.stringify(result));
      assert.equal(result.state,'report');
      assert.ok(result.bailed && result.huck && result.score > 0);
      baseline ??= result;
      assert.deepEqual(result, baseline);
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
