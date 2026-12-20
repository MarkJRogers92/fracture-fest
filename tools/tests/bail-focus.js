// The same stretch of track gets twice as much real time, with no new input.
const assert = require('node:assert/strict');
const gameOrigin = require('./game-origin.cjs');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      if (localStorage.getItem('ff-settings-v1')) return;
      localStorage.setItem('ff-settings-v1',JSON.stringify({arcadeControls:'advanced',quality:'performance',rider:'classic',volume:0}));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-course-records-v1',JSON.stringify({plaza:{best:1,cleared:Array.from({length:16},(_,i)=>'test'+i)}}));
    });
    const url = process.env.FF_TEST_URL || await gameOrigin();
    const ready = async () => {
      await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:120000});
      await page.evaluate(()=>{FF.manualFrames=true;});
    };
    await page.goto(url+'?nointro&balanceSeed=bail-focus',{timeout:150000});
    await ready();
    await page.click('#settingsbtn');
    const toggle = page.locator('#bail-focus');
    assert.equal(await toggle.isChecked(),false);
    await toggle.check();
    await page.click('#settings-back');
    // Check the write and the reload separately. A stable origin keeps
    // Chromium's storage partition the same across both documents.
    const savedFocus = () => page.evaluate(() => JSON.parse(localStorage.getItem('ff-settings-v1'))?.bailFocus);
    assert.equal(await savedFocus(), true, 'Bail Focus was saved');
    await page.reload({timeout:150000});
    await ready();
    assert.equal(await savedFocus(), true, 'Bail Focus survived reload');
    assert.ok(await toggle.isChecked());

    const measure = (ride, focus, press, safety=false) => page.evaluate(({ride,focus,press,safety})=>{
      const el=id=>document.getElementById(id);
      if (FF.G.state!=='title') { FF.key('Escape'); el('exit-run').click(); }
      if (el('bail-focus').checked!==focus) el('bail-focus').click();
      document.querySelector(safety?'[data-mode=safety]':'[data-mode=arcade]').click();
      FF.chooseRide(ride,false);
      el('startbtn').click();
      const tick=()=>FF.advance(1/60,60,false);
      tick(); FF.key('Space'); tick(); FF.G.charge=.9; FF.key('Space','keyup');
      const cue=el('huckCue'), G=FF.G;
      let warning=0, orange=0, from, locked, prompt, wait, start, end, slow=0;
      for (let i=0;i<700 && G.state==='rolling';i++) {
        if (G.bailFocusActive) slow++;
        tick();
        if (cue.hidden || G.bailQueued) continue;
        if (focus && !el('focus-hint').hidden) throw Error('Two prompts at once');
        if (cue.classList.contains('bail-soon')) {
          warning++; wait=el('huckPrompt').textContent;
        } else {
          orange++;
          from ??= G.huckFrom; start ??= G.simT; end=G.simT;
          prompt=el('huckPrompt').textContent;
        }
        if ((press==='early' && warning===3) || (press==='perfect' && orange===3)) {
          FF.key('Space'); FF.key('Space','keyup');
          locked=cue.classList.contains('bail-locked') && !G.bailFocusActive;
        }
      }
      return {ride:FF.Vehicles.current.id,warning,orange,from,start,end,slow,locked,prompt,wait,
        perfect:!!FF.run.huck,early:!!FF.run.bailTiming?.early,active:G.bailFocusActive};
    },{ride,focus,press,safety});
    for (const ride of ['cart','wheelchair','wagon','chair','gurney','scooter']) {
      const normal=await measure(ride,false), focus=await measure(ride,true);
      console.log(ride,normal.orange,focus.orange,'orange frames');
      assert.equal(focus.ride,ride);
      assert.equal(normal.slow,0);
      assert.equal(normal.prompt,'BAIL NOW');
      assert.equal(focus.wait,'WAIT FOR ORANGE');
      assert.equal(focus.prompt,'PRESS SPACE');
      assert.equal(focus.from,normal.from);
      assert.ok(normal.orange>0 && normal.warning>0);
      assert.ok(Math.abs(focus.warning-2*normal.warning)<=1);
      assert.ok(Math.abs(focus.orange-2*normal.orange)<=2);
      for (const t of ['start','end']) assert.ok(Math.abs(normal[t]-focus[t])<=1/120+1e-6);
      assert.equal(focus.active,false);
      const bail=await measure(ride,true,'perfect');
      assert.ok(bail.locked && bail.perfect && !bail.active);
    }
    const early=await measure('cart',true,'early');
    assert.ok(early.locked && !early.perfect && early.early);
    const safety=await measure('cart',true,null,true);
    assert.equal(safety.slow,0);
    assert.equal(safety.warning+safety.orange,0);
    assert.deepEqual(errors,[]);
    console.log('PASS Bail Focus');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
