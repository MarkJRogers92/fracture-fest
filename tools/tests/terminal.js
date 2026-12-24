// Terminal Velocity. Run five stops on a phone with actual launch controls.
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
    assert.ok(await page.isVisible('#tv-start'), 'Missing Terminal Velocity');
    await click('#tv-start');
    const read = key => page.evaluate(k => localStorage.getItem(k), key);
    const records = await read('ff-course-records-v1'), ghosts = await read('ff-ghost-v1');
    const visited = new Set(), owned = new Set();
    let total=0;
    const picks = async selector => page.locator(selector).evaluateAll(bs=>bs.map(b=>b.dataset.perk||b.dataset.destination));
    for(let n=1;n<=5;n++) {
      const [phase,course,mods,leg,bank] = await state();
      assert.deepEqual([phase,mods,leg,bank],['aim',[],n,total]);
      assert.ok(!visited.has(course)); visited.add(course);
      if(n===5) assert.equal(course,'airport');
      const r=await play();
      assert.equal(r.sum,total+r.score+r.bonus); total=r.sum;
      if(n===5) break;
      await click('#tour-next');
      const options = await picks('[data-perk]');
      assert.equal(new Set(options).size,3);
      assert.ok(await page.locator('[data-perk]:not([data-tier="0"])').count()>0);
      assert.ok(options.every(p=>!owned.has(p)));
      const fits=()=>page.evaluate(()=>{const d=document.querySelector('#circuit');return d.scrollWidth<=d.clientWidth+1;});
      assert.ok(await fits(), 'perks fit on phone');
      if(n===1) {
        await page.keyboard.press('Escape'); await click('#againbtn');
        const again=await play(); assert.equal(again.sum,again.score+again.bonus);
        total=again.sum;
        await click('#tour-next');
        assert.deepEqual(await picks('[data-perk]'),options,'no reroll on retry');
      }
      const choice=options.includes('lead')?'lead':options[0];
      owned.add(choice);
      await click('[data-perk="'+choice+'"]');
      const next=await picks('[data-destination]');
      assert.equal(new Set(next).size,n<4?2:1);
      assert.ok(next.every(id=>!visited.has(id)));
      assert.ok(await fits(),'destinations fit on phone');
      await click('[data-destination="'+next[n%next.length]+'"]');
      assert.deepEqual(await page.evaluate(ids=>ids.map(id=>FF.Circuit.has(id)),[...owned]),[...owned].map(()=>true));
      if(n===1) {
        await click('#settingsbtn');
        assert.ok(await page.isVisible('#tv-manifest'));
        assert.match(await page.textContent('#tv-manifest'),/Terminal Velocity · 2\/5/);
        await click('#resume');
      }
      if(owned.has('lead')) assert.equal(await page.evaluate(()=>FF.Mutators.launch()),1.25);
    }
    assert.equal(JSON.parse(await read('ff-circuit-v1')).terminal.best,total);
    assert.equal(await read('ff-course-records-v1'),records);
    assert.equal(await read('ff-ghost-v1'),ghosts);
    await click('#coursesbtn');
    assert.deepEqual(await state(),['title','mall',['glass'],0,0]);
    assert.equal(await page.evaluate(()=>FF.Mutators.launch()),1);
    assert.deepEqual(errors,[]);
    console.log('PASS Terminal Velocity', [...visited], [...owned],total);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
