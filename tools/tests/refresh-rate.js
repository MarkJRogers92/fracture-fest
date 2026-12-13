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
    const baselines = new Map();
    for (const [hz, aimSec, daily] of [[60,.5,false],[30,2.5,false],[120,.5,false],[144,2.5,false],[60,2.5,false],[60,.5,true],[60,2.5,true]]) {
      const page = await browser.newPage({ timezoneId:'UTC', viewport: {width: 800, height: 480} });
      page.on('pageerror', e => errors.push(e.message));
      // Hold the daily seed and timezone stable even across midnight.
      if (daily) await page.clock.setFixedTime(new Date('2026-12-13T12:00:00Z'));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic', motion:false }));
        localStorage.setItem('ff-tutorial-v1','done');
      });
      await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro', {timeout: 120000});
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, {timeout:120000});
      const result = await page.evaluate(({hz,aimSec,daily}) => {
        FF.manualFrames = true;
        document.querySelector('[data-mode=arcade]').click();
        document.getElementById(daily ? 'dailybtn' : 'startbtn').click();
        FF.advance(aimSec, hz, false);
        if (FF.G.state !== 'aim' || FF.G.simT !== 0 || !!FF.Daily.active !== daily) throw Error('Aim advanced the run or wrong mode launched');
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
      }, {hz,aimSec,daily});
      console.log(hz+' Hz', aimSec, daily ? 'Daily' : 'Plaza', JSON.stringify(result));
      assert.equal(result.state,'report');
      assert.ok(result.bailed && result.huck && result.score > 0);
      if (!baselines.has(daily)) baselines.set(daily, result);
      assert.deepEqual(result, baselines.get(daily));
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
