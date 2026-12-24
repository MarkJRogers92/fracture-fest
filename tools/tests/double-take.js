// An actual free Arcade run. No assignment to the rider, damage or save data.
const assert = require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    page.on('console',msg=>{if(msg.text().includes('Double Take'))console.log(msg.text());});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:false}));
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=doubletake',{timeout:150000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:150000});
    const shot=async name=>{
      if(!process.env.FF_SHOTS)return;
      await page.evaluate(()=>FF.advance(0,60,true));
      await page.screenshot({path:path.join(process.env.FF_SHOTS,'double-'+name+'.png'),timeout:90000});
    };
    const original=await page.evaluate(()=>{
      FF.manualFrames=true;
      const step=t=>FF.advance(t,60,false), click=q=>document.querySelector(q).click();
      click('[data-mode="arcade"]');click('[data-course="plaza"]');click('#startbtn');
      step(.35); FF.key('Space');step(.73);FF.key('Space','keyup');
      let bailed=false;
      for(let i=0;i<1800&&FF.G.state!=='report';i++){
        if(!bailed&&FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
          FF.key('Space');FF.key('Space','keyup');bailed=true;
        }
        step(1/60);
      }
      window.originalRun=FF.run; window.originalWorld=FF.world;
      return {state:FF.G.state,score:FF.run.score,ghost:localStorage.getItem('ff-ghost-v1'),
        chest:FF.RB.chest.translation(),credit:FF.Gear.balance(),offered:!!document.querySelector('#double-take')};
    });
    assert.equal(original.state,'report');
    assert.equal(original.offered,false,'free play should leave rescue planning to the dedicated mode');
    // Exercise the retained instant rescue branch separately from the public report.
    await page.evaluate(() => FF.DoubleTake.offer());
    assert.ok(await page.isVisible('#double-take'));
    await shot('offer');
    await page.click('#double-take');
    const status=()=>page.evaluate(()=>FF.DoubleTake.status);
    assert.equal((await status())?.phase,'rewind');
    await page.evaluate(()=>FF.advance(.8,60,false));
    const frame=await status();
    assert.equal(frame.phase,'ready');
    assert.ok(frame.original>0);
    await shot('ready');
    // Looking around the frozen rescue must not start its independent clock.
    const view = await page.evaluate(async()=>{
      const before=FF.camera.position.clone();
      const pad={mapping:'standard',axes:[0,0,1,0],buttons:Array.from({length:17},()=>({pressed:false}))};
      navigator.getGamepads=()=>[pad];
      FF.manualFrames=false;
      for(let i=0;i<4;i++) await new Promise(r=>requestAnimationFrame(r));
      FF.manualFrames=true;delete navigator.getGamepads;
      return {moved:before.distanceTo(FF.camera.position),phase:FF.DoubleTake.status.phase,time:FF.DoubleTake.status.t};
    });
    assert.ok(view.moved>.01 && view.phase==='ready' && view.time===0, JSON.stringify(view));
    const take=()=>page.evaluate(()=>{
      FF.key('ArrowLeft');
      let hold=false;
      for(let i=0;i<600&&FF.DoubleTake.status?.phase!=='done';i++){
        if(i===12)FF.key('ArrowLeft','keyup');
        if(!hold&&document.querySelector('#dt-live').dataset.cue==='hold'){
          hold=true; FF.key('Space');
        }
        FF.advance(1/60,60,false);
      }
      FF.key('Space','keyup');
      return {...FF.DoubleTake.status,hold,credit:FF.Gear.balance(),result:document.querySelector('#dt-end').innerText};
    });
    const first=await take();
    console.log(JSON.stringify(first));
    assert.equal(first.phase,'done');
    assert.ok(Number.isFinite(first.damage));
    assert.ok(first.hold,'brace prompt reached');
    assert.equal(first.credit-original.credit,first.reward);
    assert.ok([0,3,6,10].includes(first.reward));
    await shot('comparison');
    await page.evaluate(()=>{
      const el=document.getElementById('dt-scrub');
      el.value=410;el.dispatchEvent(new Event('input'));
    });
    assert.equal(await page.inputValue('#dt-scrub'),'410');
    await page.click('#dt-retry');
    const repeat=await status();
    assert.deepEqual(repeat.pose,frame.pose);
    assert.deepEqual(repeat.velocity,frame.velocity);
    const second=await take();
    assert.equal(second.damage,first.damage);
    assert.equal(second.credit,first.credit,'same rescue must not pay twice');
    await page.click('#dt-return');
    const restored=await page.evaluate(()=>({
      run:originalRun===FF.run,world:originalWorld===FF.world,
      state:FF.G.state,score:FF.run.score,ghost:localStorage.getItem('ff-ghost-v1'),
      chest:FF.RB.chest.translation(),unblocked:!FF.DoubleTake.active&&!FF.Replay.active
    }));
    assert.ok(restored.unblocked&&restored.world&&restored.run);
    for(const key of ['state','score','ghost','chest'])assert.deepEqual(restored[key],original[key],key);
    await page.click('#replaybtn');
    assert.equal(await page.evaluate(()=>FF.Replay.active),true);
    await page.keyboard.press('Escape');
    await page.click('#againbtn');
    assert.deepEqual(await page.evaluate(()=>[FF.G.state,FF.DoubleTake.active]),['aim',false]);
    assert.deepEqual(errors,[]);
    console.log('PASS Double Take · snapshot, rescue, comparison, repeat, restore and replay');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
