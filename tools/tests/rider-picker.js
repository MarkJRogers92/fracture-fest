// Exercise the real dialog, rendered poses, unlock gate and existing settings.
const assert = require('node:assert/strict');
const gameOrigin = require('./game-origin.cjs');
const {chromium} = require('playwright');
const cast = require('../../src/tripo-riders.json');
(async () => {
  const url = process.env.FF_TEST_URL || await gameOrigin();
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:680}});
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(() => {
      if (!localStorage.getItem('ff-settings-v1')) localStorage.setItem('ff-settings-v1',
        JSON.stringify({rider:'meshy',motion:true,volume:60,quality:'performance'}));
      localStorage.setItem('ff-tutorial-v1','done');
      window.testPad={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      navigator.getGamepads=()=>[window.testPad];
    });
    const visit = async () => {
      await page.goto(url+'?nointro&balanceSeed=picker',{timeout:180000});
      await page.waitForFunction(()=>window.FF&&!FF.G.splash&&FF.G.state==='title');
    };
    const saved = () => page.evaluate(()=>JSON.parse(localStorage.getItem('ff-settings-v1')).rider);
    const selected = () => page.getAttribute('#cast-grid [aria-pressed=true]','data-rider');
    const waitSkin = id => page.waitForFunction(id => !document.getElementById('cast-model').hidden &&
      FF.Outfits.rider()===id && (id==='classic' ? !FF.MeshyRider.active : FF.MeshyRider.skin===id),id);
    const pad = i => page.evaluate(async index=>{
      const k=window.testPad.buttons[index];
      k.pressed=true; await new Promise(requestAnimationFrame);
      k.pressed=false; await new Promise(requestAnimationFrame);
    },i);
    await visit();
    await page.click('#rider-change');
    await waitSkin('meshy');
    assert.equal(await page.locator('#cast-grid button').count(),9);
    // The hosted game fetches each portrait lazily after the picker opens.
    assert.equal(await page.locator('#cast-grid img').count(),9);
    await page.waitForFunction(()=>[...document.querySelectorAll('#cast-grid img')].every(i=>i.complete));
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#cast-grid img')].every(i=>i.naturalWidth>100)));
    const memory = await page.evaluate(()=>localStorage.getItem('ff-quips-v1'));
    // Reduced motion holds the head still. Only the recorded line should
    // drive the lips, even when the player stops the audition mid-sentence.
    const idle = await page.evaluate(()=>FF.MeshyRider.facialPose[15]);
    await page.click('#cast-hear');
    await page.waitForFunction(rest=>FF.Banter.speaking && FF.MeshyRider.speaking &&
      Math.abs(FF.MeshyRider.facialPose[15]-rest)>.1,idle,{timeout:15000});
    await page.click('[data-rider=patient]');
    assert.equal(await page.evaluate(()=>!!FF.Banter.speaking),false);
    assert.ok(await page.isDisabled('#cast-select'));
    assert.ok(await page.isDisabled('#cast-customize'));
    assert.match(await page.innerText('#cast-status'),/Daily Drill/);
    await page.click('#cast-random');
    const randomPick = await selected();
    assert.notEqual(randomPick,'patient');
    // A pointer click previews even the current rider. Button.click() sends
    // a keyboard activation, which confirms if Random already picked that card.
    await waitSkin(randomPick);
    await page.evaluate(first=>{
      for (const id of [first,'zero','gram','crew','punk'])
        document.querySelector('[data-rider="'+id+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
    },randomPick);
    await waitSkin('punk');
    assert.ok(await page.locator('#roster').isVisible());
    assert.equal(await saved(),'meshy');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('#roster').open&&FF.MeshyRider.skin==='meshy');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'rider-change');
    assert.equal(await page.getAttribute('#cast-hear','aria-pressed'),'false');
    await page.click('#rider-change');
    await page.keyboard.press('ArrowUp');
    assert.equal(await selected(),'gram');
    await pad(15);
    assert.equal(await selected(),'pops');
    await pad(1);
    assert.equal(await saved(),'meshy');
    assert.equal(await page.evaluate(()=>FF.G.state),'title');
    await page.click('#rider-change');
    for (const id of ['classic','meshy',...Object.keys(cast)]) {
      await page.click('[data-rider='+id+']');
      await waitSkin(id);
      const sample = await page.evaluate(()=>{
        const c=document.querySelector('#cast-model'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let opaque=0,empty=0;
        for(let i=3;i<data.length;i+=4) { if(data[i]===255) opaque++; if(!data[i]) empty++; }
        return {opaque,empty,quote:document.querySelector('#cast-quote').textContent,err:FF.renderer.getContext().getError()};
      });
      assert.ok(sample.opaque>10000 && sample.empty>10000,id+' rendered cutout');
      assert.ok(sample.quote.length>12);
      assert.equal(sample.err,0);
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem('ff-quips-v1')),memory);
    await page.click('#cast-customize');
    await page.waitForFunction(()=>FF.Gear.tab()==='wardrobe');
    await page.click('.gear-close');
    await page.waitForSelector('#roster[open]');
    await waitSkin('disco');
    assert.equal(await selected(),'disco');
    assert.equal(await saved(),'meshy');
    for(const [width,height] of [[390,844],[844,390],[320,568]]) {
      await page.setViewportSize({width,height});
      const layout=await page.evaluate(()=>{
        const d=document.getElementById('roster');
        return [d.scrollWidth-d.clientWidth,document.getElementById('cast-select').getBoundingClientRect().bottom<=innerHeight];
      });
      assert.deepEqual(layout,[0,true]);
    }
    await page.click('#cast-select');
    assert.equal(await saved(),'disco');
    await page.evaluate(()=>localStorage.setItem('ff-drill-v1',JSON.stringify({days:{},patient:true,lastMet:'',streak:0})));
    await visit();
    assert.equal(await saved(),'disco','chosen rider survives a return visit');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ff-drill-v1'))?.patient),true,'Patient unlock survives a return visit');
    await page.waitForFunction(()=>FF.MeshyRider.skin==='disco');
    assert.equal(await page.inputValue('#ride-skin'),'disco');
    await page.click('#rider-change');
    await page.click('[data-rider=patient]');
    await waitSkin('patient');
    await page.click('#cast-select');
    assert.equal(await saved(),'patient');
    await page.click('#startbtn');
    await page.waitForFunction(()=>FF.G.state==='aim'&&FF.Outfits.rider()==='patient');
    assert.deepEqual(errors,[]);
    console.log('PASS rider picker: portraits, rendered cast, rapid picks, random, cancel, keyboard, controller, Wardrobe, sizes, save, unlock and start');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
