// Offline acceptance. Real in-game inputs only. Each call borrows a ride and leaves normal records alone.
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>{console.error('PAGE',e.message); errors.push(e.message);});
    await page.addInitScript(()=>localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:true})));
    const url=pathToFileURL(path.resolve(__dirname,'../../index.html'));
    await page.goto(url.href+'?nointro&balanceSeed=dispatch',{timeout:120000,waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.FF&&FF.G.state==='title',null,{timeout:120000});
    const initial=await page.evaluate(()=>{
      FF.manualFrames=true;
      document.querySelector('[data-mode=safety]').click();
      document.getElementById('more-modes').click();
      document.getElementById('dispatchbtn').click();
      return {n:document.querySelectorAll('#dispatch [data-call]').length, screen:document.querySelector('#dispatch').scrollWidth-document.querySelector('#dispatch').clientWidth,course:FF.course.id,ride:FF.Vehicles.current.id,savedRide:localStorage.getItem('ff-ride-v1')};
    });
    assert.equal(initial.n,6);
    assert.ok(initial.screen<=1);
    if(process.env.FF_GOAL_SHOTS)await page.screenshot({path:path.resolve(process.env.FF_GOAL_SHOTS,'dispatch.png')});
    const failures=[];
    for(const id of ['catch','cargo','gurney','train','save','mall']){
      const run=await page.evaluate(id=>{
        const $=s=>document.querySelector(s), step=(n=1)=>FF.advance(n/60,60,false);
        if(!FF.Dispatch.visible){$('#more-modes').click();$('#dispatchbtn').click();}
        $('#dispatch [data-call="'+id+'"]').click();
        step(12);
        const start=$('#hint').innerText,ride=FF.Vehicles.current.id;
        FF.key('Space');step(id==='train'?48:5);FF.key('Space','keyup');
        const x=FF.run.dispatch, taps=[],dir=x.side>0?'ArrowLeft':'ArrowRight';
        const keys={};
        function hold(key,on){
          if(!!keys[key]===!!on)return;
          FF.key(key,on?'keydown':'keyup');keys[key]=!!on;
          taps.push([key,!!on,Math.round(x.elapsed*100)]);
        }
        for(let i=0;i<1500&&FF.G.state!=='report';i++){
          if(id==='catch')hold(dir==='ArrowLeft'?'ArrowRight':'ArrowLeft',Math.abs(FF.SafetyMat.current.x)>.1);
          if(id==='gurney'||id==='cargo')hold('ShiftLeft',true);
          if(id==='save'&&FF.SafetyAir.ringState()==='now')hold('Space',true);
          if(id==='mall'){
            const hint=$('#hint').textContent;
            hold('ArrowLeft',hint.includes('Steer left'));
            hold('ArrowRight',hint.includes('Steer right'));
          }
          step();
        }
        for(const k in keys)hold(k,false);
        const result={id,ride,start,summary:$('#report').innerText,dispatch:x,taps,release:FF.run.releaseCause,cp:FF.cart.translation(),p:FF.RB.pelvis.translation(),mat:FF.SafetyMat.current,state:FF.G.state};
        $('#coursesbtn')?.click();
        result.restore={course:FF.course.id,ride:FF.Vehicles.current.id,active:FF.Dispatch.active};
        return result;
      },id);
      console.log(JSON.stringify(run));
      assert.equal(run.state,'report');
      if(id==='gurney')assert.equal(run.ride,'gurney');
      if(!run.dispatch.result?.ok)failures.push(id);
      assert.deepEqual(run.restore,{course:initial.course,ride:initial.ride,active:null});
    }
    // Let the rider drop without a brace, retry, and get back to the caller
    // list. A failure cannot erase the successful rescue banked above.
    const missed=await page.evaluate(()=>{
      const click=id=>document.getElementById(id).click();
      const before=FF.Dispatch.records().save;
      click('more-modes');click('dispatchbtn');
      document.querySelector('#dispatch [data-call="save"]').click();
      FF.advance(.15,60,false);
      FF.key('Space'); FF.key('Space','keyup');
      for(let n=0;n<48&&FF.G.state!=='report';n++)FF.advance(.25,60,false);
      const outcome=FF.run.dispatch.result;
      const retry=()=>{
        FF.key('KeyR');FF.key('KeyR','keyup');
        return [FF.Dispatch.active?.id,FF.G.state,FF.run.dispatch.elapsed,FF.run.dispatch.result??null];
      };
      const after=FF.Dispatch.records().save;
      const reset=retry();
      FF.key('Space'); FF.key('Space','keyup');
      for(let n=0;n<48&&FF.G.state!=='report';n++)FF.advance(.25,60,false);
      click('dispatch-list');
      const visible=FF.Dispatch.visible;
      document.querySelector('#dispatch [data-back]').click();
      return {outcome,before,after,reset,visible,active:FF.Dispatch.active};
    });
    assert.equal(missed.outcome.ok,false);
    assert.equal(missed.outcome.points,0);
    assert.ok(missed.before>0);
    assert.equal(missed.before,missed.after);
    assert.deepEqual(missed.reset,['save','aim',0,null]);
    assert.equal(missed.visible,true);
    assert.equal(missed.active,null);
    assert.deepEqual(errors,[]);
    const records=await page.evaluate(()=>[FF.Dispatch.records(),...['ff-safety-records-v1','ff-safety-judges-v1','ff-ride-v1','ff-ghost-v1'].map(k=>localStorage.getItem(k))]);
    console.log('Final marks, medals, judges, ride and ghost',records);
    assert.deepEqual(records.slice(1),[null,null,initial.savedRide,null]);
    assert.deepEqual(failures,[]);
    console.log('PASS all six dispatch calls');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
