// Full browser runs, using the same charge, bail, brace and draft controls as the player.
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  await p.addInitScript(()=>{localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'})); localStorage.setItem('ff-tutorial-v1','done')});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=risk',{timeout:180000});
  await p.waitForFunction(()=>window.FF&&FF.G.state==='title',null,{timeout:180000});
  await p.evaluate(()=>{FF.manualFrames=true});
  const click=sel=>p.evaluate(sel=>{const el=document.querySelector(sel);if(!el?.getClientRects().length)throw Error('Missing control '+sel);el.click();FF.advance(.06,60,false)},sel);
  const state=()=>p.evaluate(()=>[FF.G.state,FF.course.id,FF.Circuit.leg,FF.Circuit.bank]);
  const play=(fraction=.5)=>p.evaluate(fraction=>{
    const G=FF.G, keys=FF.key;
    const down=k=>keys(k),up=k=>keys(k,'keyup');
    FF.advance(.3,60,false); down('Space'); FF.advance(.1,60,false);
    const range=FF.SafetyMat.power();
    G.charge=FF.Circuit.care?(range?range[0]+fraction*(range[1]-range[0]):FF.course.id==='garage'?.16:.62):.83;
    up('Space');
    const care=FF.Circuit.care;
    if(!care){
      if(FF.CalledShot.want)throw Error('Unscored shot on Stunt Circuit');
      if(!document.getElementById('touch-forward').getClientRects().length || !document.getElementById('touch-back').getClientRects().length)throw Error('Missing launch directions');
      down('ShiftLeft');
    }
    let pressed=false,air=0,rebound=false;
    for(let i=0;i<3300&&G.state!=='report';i++){
      if(!pressed&&G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
        pressed=true;down('Space');up('Space');
      }
      if(G.state==='ragdoll'){
        air++;
        if(air===3)down('ArrowDown');
        if(air===18&&!care){up('ShiftLeft');down('Space')}
        if(air===26&&care)down('Space');
        if(care&&air===42)down('ShiftLeft');
        if(care&&air===46)up('ShiftLeft');
        if(!care&&!rebound&&FF.run.style.window>G.simT){
          up('Space');down('ShiftLeft');rebound=true;
        }
      }
      FF.advance(1/60,60,false);
    }
    for(const k of ['Space','ArrowDown','ShiftLeft'])up(k);
    if(G.state!=='report')throw Error('No report');
    if(!care && FF.Circuit.result.score!==FF.Style.score()+FF.Circuit.bonuses(FF.run).reduce((n,row)=>n+row[2],0))throw Error('Stunt total includes non-stunt points');
    return {course:FF.course.id,result:FF.Circuit.result,style:FF.run.style?.moves,rescue:FF.run.recovered,copay:FF.run.copay,cart:FF.run.cartWrecks||0,air,landing:FF.run.safe?.target?.grade,range,charge:G.charge,miss:FF.run.safe?.target?.miss};
  },fraction);
  await click('[data-mode=safety]');await click('#more-modes');
  assert.ok(await p.isVisible('#carebtn'),'Missing Critical Condition in Safety');
  for (const kind of ['care','stunt']){
    const care=kind==='care';
    if(!care){await click('[data-mode=arcade]');await click('#more-modes');}
    await click(care?'#carebtn':'#circuitbtn');
    if(!care)await click('#stunt-card');
    await click('#risk-start');
    const saved=()=>p.evaluate(()=>['ff-course-records-v1','ff-safety-records-v1','ff-ghost-v1'].map(k=>localStorage.getItem(k)));
    const before=await saved();
    let sum=0,cart=0,poses=0,rebounds=0,recoveries=0,copay=0;
    for(let i=0;i<5;i++){
      const [phase,course,leg,bank]=await state();assert.deepEqual([phase,leg,bank],['aim',i+1,sum]);
      if(i===4)assert.equal(course,'airport');
      const r=await play();console.log(JSON.stringify(r));
      assert.ok(r.result);cart+=r.cart;poses+=r.style?.length||0;
      if(r.style?.includes('rebound'))rebounds++;
      if(r.rescue)recoveries++;
      if(r.copay)copay++;
      if(i===4){
        if(care){
          // The HUD recommends a band. Keep every retry inside it, using
          // the same evacuation lane, perks, cart release and brace timing.
          let attempt=r;
          for(const fraction of [.25,.75,0,1]){
            if(['mat','bull'].includes(attempt.landing)) break;
            await click('#againbtn');
            assert.deepEqual((await state()).slice(0,3),['aim','airport',5]);
            attempt=await play(fraction);
            assert.deepEqual(attempt.range,r.range);
            console.log('Evacuation',fraction,JSON.stringify(attempt));
          }
          assert.ok(['mat','bull'].includes(attempt.landing),'reachable evacuation mat at recommended charge');
        }
        break;
      }
      await click('#tour-next');
      const offers=()=>p.locator('[data-perk]').evaluateAll(els=>els.map(x=>x.dataset.perk));
      const initial=await offers();assert.equal(new Set(initial).size,3);
      await click('[data-perk]');await click('#tour-back');assert.deepEqual(await offers(),initial);
      if(i===0){
        await click('#tour-back');await click('#againbtn');assert.equal((await state())[3],sum);
        const retry=await play();r.result=retry.result;await click('#tour-next');assert.deepEqual(await offers(),initial);
      }
      sum=r.result.sum;
      await click('[data-perk]');await click('[data-destination]');
    }
    assert.deepEqual(await saved(),before);
    if(care)assert.ok(cart>0,'the abandoned cart broke a target');
    else assert.ok(poses>=5);
    if(care){assert.ok(recoveries>0);assert.ok(copay>0)}
    else assert.ok(rebounds>0);
    const best=await p.evaluate(k=>JSON.parse(localStorage.getItem('ff-circuit-v1'))[k],kind);
    assert.ok(best.best>0);
    await click('#coursesbtn');assert.equal((await state())[2],0);
    assert.equal((await state())[1],'plaza');
  }
  await click('#more-modes');await click('#circuitbtn');await click('#book-btn');
  assert.ok(await p.locator('.stunt-entry').count()>=12);
  assert.deepEqual(errors,[]);console.log('PASS Critical Condition, Stunt Circuit, retry, goals, book and record isolation');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
