// Run the original first, then branch six times. A second pass must not
// pay another full reward or touch the original course score and replay.
const assert=require('node:assert/strict'), path=require('node:path');
const {chromium}=require('playwright'), {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
    await p.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
    });
    await p.goto(pathToFileURL(path.join(__dirname,'../../index.html')).href+'?nointro&balanceSeed=doubletake',{timeout:180000});
    await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:180000});
    const shot=async name=>{
      if(!process.env.FF_SHOTS)return;
      await p.evaluate(()=>FF.advance(0,60,true));
      await p.screenshot({path:path.join(process.env.FF_SHOTS,'rescue-'+name+'.jpg'),quality:90,timeout:90000});
    };
    await p.evaluate(async()=>{
      FF.manualFrames=true;await document.fonts.ready;
      document.querySelector('[data-mode=safety]').click();
      FF.DoubleTake.open();
    });
    await shot('intro');
    await p.click('#rk-launch');
    const original=await p.evaluate(()=>{
      const step=t=>FF.advance(t,60,false);step(.35);
      FF.key('Space');step(.73);FF.key('Space','keyup');
      let bailed=false;
      for(let i=0;i<1800&&FF.G.state!=='report';i++){
        if(!bailed&&FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
          FF.key('Space');FF.key('Space','keyup');bailed=true;
        }
        step(1/60);
      }
      window.originalRun=FF.run;window.originalWorld=FF.world;
      return [FF.G.state,FF.DoubleTake.dedicated,FF.Gear.balance(),FF.run.score,FF.run.shareScore];
    });
    assert.equal(original[0],'report');assert.equal(original[1],true);
    await p.click('#double-take');
    await p.waitForSelector('#rk-editor');
    await shot('planner');
    for(const [width,height] of [[320,568],[844,390],[1280,720],[390,844]]){
      await p.setViewportSize({width,height});
      const layout=await p.evaluate(()=>{
        const r=document.getElementById('rk-editor');
        return [r.scrollWidth,r.clientWidth,r.scrollHeight,r.clientHeight];
      });
      console.log('layout',width,layout);assert.ok(layout[0]<=layout[1]+1);
      if(width===844||width===1280)await shot('planner-'+width);
    }
    await p.locator('#rk-route').click({position:{x:60,y:50}});
    const changed=await p.inputValue('#rk-time');
    await p.click('#rk-first');
    assert.notEqual(await p.inputValue('#rk-time'),changed);
    await p.click('[data-kit="5"]');await p.click('#rk-place');
    assert.match(await p.innerText('#rk-left'),/^1 /);
    assert.equal(await p.isDisabled('[data-kit="0"]'),true);
    await p.click('[data-kit="2"]');await p.click('#rk-place');
    assert.match(await p.innerText('#rk-left'),/^0 /);
    await shot('placed');
    await p.click('#rk-undo');await p.click('#rk-undo');
    assert.match(await p.innerText('#rk-left'),/^6 /);
    const expected=['mat','net','foam','spring','van','duck'];
    const results=[];
    for(let i=0;i<expected.length;i++){
      const name=expected[i];
      if(i)await p.evaluate(()=>{document.getElementById('rk-plans').click();document.getElementById('rk-undo').click()});
      await p.evaluate(i=>{
        document.querySelector('[data-kit="'+i+'"]').click();
        document.getElementById('rk-place').click();document.getElementById('rk-run').click();
      },i);
      const ready=await p.evaluate(()=>FF.DoubleTake.status);
      assert.equal(ready.phase,'ready');assert.deepEqual(ready.equipment,[name]);
      if(i===0||i===4||i===5){
        await p.evaluate(()=>{FF.key('ArrowUp');FF.advance(.04,60,false);FF.key('ArrowUp','keyup');FF.advance(1.15,60,false)});
        await shot(name);
        await p.keyboard.press('r');
      }
      const live=await p.evaluate(()=>{
        FF.key('ArrowUp');FF.advance(.04,60,false);FF.key('ArrowUp','keyup');
        for(let i=0;i<800&&FF.DoubleTake.status.phase!=='done';i++)FF.advance(1/60,60,false);
        const stats=JSON.parse(localStorage.getItem('ff-crash-rescue-v1')||'{}').plaza;
        return {...FF.DoubleTake.status,result:document.getElementById('rk-result').innerText,stats};
      });
      console.log(name,live.damage,live.connected,live.result);results.push(live);
      assert.ok(Number.isSafeInteger(live.damage));assert.equal(live.phase,'done');
      if(live.damage<live.original){
        const goal=original[4]+Math.round(original[4]*(live.original-live.damage)/live.original);
        assert.ok(live.stats?.score>=goal);assert.ok(live.stats.stars>0);
      }
      if(!i)await shot('result');
    }
    assert.ok(results.some(r=>r.damage<r.original&&r.connected.length));
    await p.click('#dt-return');
    assert.deepEqual(await p.evaluate(()=>[FF.run===originalRun,FF.world===originalWorld,FF.run.score,FF.Gear.balance()]),[true,true,original[3],original[2]+Math.max(...results.map(r=>r.reward))]);
    await p.click('#replaybtn');await p.keyboard.press('Escape');
    await p.click('#coursesbtn');
    assert.deepEqual(await p.evaluate(()=>[FF.mode,FF.G.state,FF.DoubleTake.dedicated]),['safety','title',false]);
    assert.deepEqual(errors,[]);
    console.log('PASS Crash & Rescue · six devices, budget, undo, score, repeat reward cap, replay and Safety return');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
