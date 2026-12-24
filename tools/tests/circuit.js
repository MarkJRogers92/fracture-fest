// Play all three legs using real game controls. A retry must replace the current
// score, and exiting to the picker must put the player's setup back.
const legacyMode = require('./legacy-modes.cjs');
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ motion: true, quality: 'performance', rider: 'classic' }));
      localStorage.setItem('ff-mutators-v1', '["glass"]');
    });
    await page.goto(pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=tour', {timeout:180000});
    await page.waitForFunction(() => !!window.FF, null, {timeout:180000});
    await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; });
    const click = selector => page.evaluate(selector => {
      const el = document.querySelector(selector);
      if (!el || !el.getClientRects().length) throw Error('Missing button ' + selector);
      el.click(); FF.advance(0.06, 60, false);
    }, selector);
    const state = () => page.evaluate(() => [FF.G.state, FF.course.id, FF.Mutators.active(), FF.Circuit.leg, FF.Circuit.bank]);
    const play = () => page.evaluate(() => {
      FF.key('Space'); FF.advance(0.4,60,false); FF.G.charge=0.87; FF.key('Space','keyup');
      for(let i=0;i<1800 && FF.G.state!=='report';i++) FF.advance(1/30,30,false);
      if (FF.G.state !== 'report') throw Error('Run failed to settle');
      return FF.Circuit.result;
    });
    await click('#venue-change');
    await click('[data-course="mall"]');
    await page.focus('#venue-change');
    await legacyMode(page, 'circuit');
    assert.ok(await page.isVisible('#circuit'));
    assert.equal(await page.locator('[data-tour]').count(),3);
    const fits = () => page.evaluate(() => {
      const d = document.getElementById('circuit');
      return d.open && d.scrollWidth <= d.clientWidth+1 && [...d.querySelectorAll('button')].every(el => el.getBoundingClientRect().right <= innerWidth);
    });
    assert.ok(await fits());
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'venue-change');
    await legacyMode(page, 'circuit'); await click('#tour-start');
    assert.deepEqual(await state(), ['aim','plaza',[],1,0]);
    const initial=await play(); assert.equal(initial.sum,initial.score+initial.bonus);
    await click('#againbtn');
    assert.deepEqual(await state(), ['aim','plaza',[],1,0]);
    const a=await play(); assert.equal(a.sum,a.score+a.bonus);
    await click('#tour-next'); assert.ok(await fits());
    await page.keyboard.press('Escape'); assert.equal((await state())[4],0);
    await click('#tour-next'); await click('[data-boost="moon"]');
    assert.deepEqual(await state(),['aim','skatepark',['moon'],2,a.sum]);
    const b=await play(); assert.equal(b.sum,a.sum+b.score+b.bonus);
    await click('#tour-next'); await click('[data-boost="rocket"]');
    assert.deepEqual(await state(), ['aim','loading-dock',['moon','rocket'],3,b.sum]);
    const c=await play();
    assert.equal(c.sum,b.sum+c.score+c.bonus);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ff-circuit-v1')).street.best), c.sum);
    await click('#coursesbtn');
    assert.deepEqual(await state(),['title','mall',['glass'],0,0]);
    await legacyMode(page, 'circuit'); await click('[data-tour="medic"]'); await click('#tour-start');
    assert.equal(await page.evaluate(()=>document.querySelector('[data-ride=wheelchair]').getAttribute('aria-pressed')),'true');
    await click('#settingsbtn'); await click('#exit-run');
    assert.deepEqual(await state(),['title','mall',['glass'],0,0]);
    assert.deepEqual(errors,[]);
    console.log('PASS Crash Circuit, retry, carry, boosts, personal best, restore and phone', a,b,c);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
