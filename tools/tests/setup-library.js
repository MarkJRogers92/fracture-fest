// Exercise saved presets, link import and unlock protection in the running game.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const origin = require('./game-origin.cjs');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultNavigationTimeout(120000); // Also cover subsequent offline imports on software-rendered CI.
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality:'performance', volume:0, rider:'classic'}));
      localStorage.setItem('ff-tutorial-v1','done');
      Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{writeText:async text => { window.copiedSetup = text; }}});
    });
    const url = await origin();
    await page.goto(url + '?nointro', {waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(() => window.FF && !FF.G.splash, null, {timeout:120000});
    await page.evaluate(() => {
      FF.manualFrames = true;
      document.querySelector('[data-mode=arcade]').click();
      document.querySelector('[data-course=plaza]').click();
      document.getElementById('startbtn').click(); FF.advance(.3,60,false);
    });
    const checked = await page.evaluate(() => {
      const d = FF.Dressing;
      const legacy = d.decode('FFSET1:plaza:spring,barrel,wet');
      const valid = d.decode('FFSET2:plaza:cart:moon,rocket:spring,barrel,wet');
      const invalid = ['FFSET2:plaza:bad:moon:none,none,none', 'FFSET2:plaza:cart:moon,moon:none,none,none',
        'FFSET2:plaza:cart:constructor:none,none,none', 'FFSET2:constructor:cart:-:none,none,none',
        'FFSET2:plaza:cart:-:none,unknown,none'].map(c => d.decode(c).ok);
      const locked = d.loadSetup('FFSET2:plaza:cart:bullet:spring,barrel,wet');
      return {legacy,valid,invalid,locked, state:FF.G.state};
    });
    assert.equal(checked.legacy.ok,true);
    assert.deepEqual(checked.valid,{ok:true,course:'plaza',ride:'cart',mods:['moon','rocket'],layout:{landing:'spring',floor:'barrel',bollards:'wet'}});
    assert.deepEqual(checked.invalid,[false,false,false,false,false]);
    assert.equal(checked.locked.ok,false); assert.equal(checked.state,'aim');
    await page.evaluate(() => {
      FF.Dressing.set('plaza',{landing:'spring',floor:'barrel',bollards:'wet'});
      FF.Mutators.set(['moon']);
      FF.advance(.1,60,false);
      document.querySelector('[data-share=library]').click();
    });
    assert.equal(await page.locator('#setup-library').evaluate(d=>d.open),true);
    await page.locator('#setup-name').fill('<img src=x>');
    await page.locator('[data-sl=save]').click();
    assert.equal(await page.locator('#setup-library .sl-list img').count(),0);
    assert.match(await page.locator('#setup-library .sl-list').innerText(), /<img src=x>/);
    await page.locator('#setup-library summary').click();
    await page.locator('[data-sl=code]').click();
    const code = await page.evaluate(() => window.copiedSetup);
    assert.equal(code,'FFSET2:plaza:cart:moon:spring,barrel,wet');
    await page.locator('[data-sl=link]').click();
    const link = await page.evaluate(() => window.copiedSetup);
    const shared = new URL(link);
    assert.equal(shared.origin+shared.pathname,'https://markjrogers92.github.io/fracture-fest/');
    assert.deepEqual([...shared.searchParams], [['setup',code]]);
    assert.equal(shared.hash,'');
    await page.evaluate(() => {
      FF.Dressing.loadSetup('FFSET2:garage:cart:rocket:none,none,none');
    });
    await page.getByRole('button',{name:'Load <img src=x>'}).click();
    const loaded = await page.evaluate(() => [FF.course.id,FF.Vehicles.current.id,FF.Mutators.active(),FF.Dressing.encodeFull()]);
    assert.deepEqual(loaded,['plaza','cart',['moon'],code]);
    await page.evaluate(() => document.querySelector('[data-share=library]').click());
    await page.getByRole('button',{name:'Delete <img src=x>'}).click();
    assert.match(await page.locator('.sl-list').innerText(),/No saved setups/);
    await page.locator('[data-sl=close]').click();
    const saved = await page.evaluate(() => [localStorage.getItem('ff-dressing-v1'),localStorage.getItem('ff-mutators-v1'),localStorage.getItem('ff-ride-v1')]);
    // Links are previewed for this visit. The recipient's saved setup remains unchanged.
    await page.goto(url + '?nointro&setup=' + encodeURIComponent('FFSET2:garage:cart:rocket:wet,none,none'), {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.FF && !FF.G.splash, null, {timeout:120000});
    const linked = await page.evaluate(() => [FF.course.id,FF.Mutators.active(),FF.Dressing.encodeFull(),
      localStorage.getItem('ff-dressing-v1'),localStorage.getItem('ff-mutators-v1'),localStorage.getItem('ff-ride-v1')]);
    assert.deepEqual(linked.slice(0,3),['garage',['rocket'],'FFSET2:garage:cart:rocket:wet,none,none']);
    assert.deepEqual(linked.slice(3),saved);
    assert.deepEqual(errors,[]);
    console.log('setup-library: PASS');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
