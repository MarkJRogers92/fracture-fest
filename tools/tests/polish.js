// 2.10 recommendations and remapped play use the same inputs as a real keyboard.
const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const origin = require('./game-origin.cjs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const url=(process.env.FF_TEST_URL || await origin())+'?nointro&balanceSeed=polish';
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(120000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      if(sessionStorage.seeded)return;
      sessionStorage.seeded='yes';
      localStorage.setItem('ff-settings-v1',JSON.stringify({arcadeControls:'advanced',quality:'performance',volume:0,rider:'classic',motion:true,bailFocus:true}));
    });
    const load=async()=>{
      await page.goto(url);await page.waitForFunction(()=>window.FF && !FF.G.splash && FF.G.state==='title');
    };
    const shot=async name=>{if(process.env.FF_SHOTS)await page.screenshot({path:process.env.FF_SHOTS+'/'+name+'.png'})};
    await load();
    assert.match(await page.innerText('[data-next]'),/learn to bail/i);
    await page.evaluate(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-course-records-v1',JSON.stringify({plaza:{best:5000,cleared:['huck']}}));
    });
    await page.click('#settingsbtn');
    await page.click('#bindings summary');
    const bind=async(id,key)=>{await page.click('[data-bind="'+id+'"]');await page.keyboard.press(key);};
    await bind('Space','KeyF'); await bind('ShiftLeft','KeyJ');await bind('KeyW','KeyI');
    await bind('KeyR','KeyP');assert.match(await page.innerText('#bind-note'),/reserved/i);
    await page.keyboard.press('Escape');
    assert.ok(await page.isVisible('#pause-settings'));
    await bind('KeyR','KeyT');await shot('keymap');
    await page.click('#settings-back');
    await load();
    assert.match(await page.innerText('[data-next]'),/rail inspector/i);
    await shot('suggestion');
    await legacyMode(page, 'safety');
    assert.match(await page.innerText('.trial-target'),/first medal/i);
    await page.click('[data-mode=career]');
    await page.click('[data-suggest]');
    assert.match(await page.getAttribute('#startbtn','aria-label'),/Start contract/);
    await page.click('[data-mode=arcade]');
    await page.evaluate(()=>{FF.manualFrames=true});
    await page.click('[data-next]');
    assert.match(await page.innerText('#hint'),/handrail/i);
    const result=await page.evaluate(()=>{
      const step=(n=1)=>FF.advance(n/60,60,false);
      const key=(k,release=false)=>FF.key(k,release?'keyup':'keydown');
      step(20);key('Space');step();const old=FF.G.charging;key('Space',true);
      key('KeyF');step();const charge=FF.G.charging;FF.G.charge=.85;key('KeyF',true);
      const cue=document.getElementById('huckCue');
      for(let i=0;i<500&&(cue.hidden||cue.classList.contains('bail-soon'));i++)step();
      const prompt=document.getElementById('huckPrompt').textContent;
      key('KeyF');for(let i=0;i<180&&FF.G.state==='rolling';i++)step();
      key('KeyI');key('KeyJ');step(6);
      const both=document.getElementById('hint').innerText;
      key('KeyF',true);step(6);
      const pose=FF.run.style.pose, guide=document.getElementById('air-keys').innerText;
      key('KeyI',true);key('KeyJ',true);key('KeyT');step();
      return {old,charge,prompt,both,pose,guide,state:FF.G.state};
    });
    assert.equal(result.old,false);assert.ok(result.charge);
    assert.equal(result.prompt,'PRESS F');assert.match(result.both,/release F to pose/i);
    assert.equal(result.pose,'reach');assert.match(result.guide,/\bJ\b/);assert.equal(result.state,'aim');
    await page.click('#settingsbtn');await page.click('#pm-settings');
    if(!(await page.isVisible('#bind-reset')))await page.click('#bindings summary');
    await page.click('#bind-reset');
    assert.equal(await page.innerText('[data-bind=Space] kbd'),'Space');
    assert.deepEqual(errors,[]);console.log('PASS guided goals, reset, reserved keys, remapped flight, hints and retry');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
