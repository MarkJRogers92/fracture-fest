// Regression: one stable lineup across tabs. Use only public controls for entry and back.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 await p.addInitScript(()=>{
   localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:true}));
   localStorage.setItem('ff-tutorial-v1','done');
   window.testPad={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   navigator.getGamepads=()=>[window.testPad];
 });
 await p.goto(await require('./game-origin.cjs')()+'?nointro&balanceSeed=lineup',{timeout:180000});
 await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:140000});
 await p.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;FF.advance(.2,30,true)});
 const click=async s=>p.locator(s).first().tap({timeout:7000});
 const press=k=>p.keyboard.press(k);
 const tap=i=>p.evaluate(async i=>{
   FF.manualFrames=false;
   for(const state of [true,false]){
     testPad.buttons[i].pressed=state;testPad.buttons[i].value=Number(state);
     await new Promise(requestAnimationFrame);
   }
   FF.manualFrames=true;
 },i);
 const open=async tab=>{await click('[data-mode='+tab+']');await click('#more-modes')};
 const lineup=()=>p.evaluate(()=>[FF.G.state,FF.course.id,FF.Career.viewing,FF.mode,document.getElementById('mode-drawer').hidden]);
 const dialogs={
   'pick-chain':'mode-brief',companybtn:'production','mode-drive':'circuit',circuitbtn:'circuit','mode-book':'stunt-school',crashrescuebtn:'rk-brief',
   dispatchbtn:'dispatch',carebtn:'circuit','pick-iron':'mode-brief',multiplayerbtn:'party-night','mode-ghost':'party-night',
   'pick-day':'mode-brief','pick-drill':'mode-brief','pick-skill':'mode-brief','hh-open':'ff-hall','mode-tv':'tv-studio'
 };
 if(!process.env.FF_STARTS_ONLY)for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[375,667],[667,375],[1280,720]]){
   await p.setViewportSize({width,height});
   for(const tab of ['arcade','safety','career']){
     await open(tab);
     const layout=await p.evaluate(()=>{
       const pick=document.getElementById('mode-drawer');
       const items=[...document.querySelectorAll('#mode-picker button,#mode-drawer button')];
       const bad=items.filter(e=>{const r=e.getBoundingClientRect();return r.height<39||r.width<39||!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||e.scrollWidth>e.clientWidth+1});
       return [items.length,bad.map(b=>b.id||b.textContent),!!document.getElementById('startbtn').getClientRects().length,pick.scrollWidth<=pick.clientWidth+1];
     });
     assert.deepEqual(layout,[22,[],false,true],width+' '+tab+' '+JSON.stringify(layout));
     if(width===390){
       const before=await lineup();
       for(const [id,target] of Object.entries(dialogs)){
         await click('#'+id);
         assert.equal(await p.evaluate(()=>document.querySelector('dialog[open]')?.id),target,tab+' '+id);
         if(id==='pick-chain'){
           const cards=p.locator('#chain-menu [data-chain]');
           assert.deepEqual(await cards.evaluateAll(items=>items.map(b=>b.dataset.chain)),
             ['site','scrapyard','lodge','museum','superstore','studio']);
           assert.equal(await p.evaluate(()=>document.activeElement.dataset.chain),'site');
           assert.equal(await cards.evaluateAll(items=>items.every(b=>{
             const r=b.getBoundingClientRect();
             return r.height>=39&&b.scrollWidth<=b.clientWidth+1&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
           })),true,'every event is reachable');
         }
         if(id==='pick-iron')assert.equal(await p.locator('#ironbtn').count(),0);
         if(id==='mode-ghost')assert.ok(await p.locator('#pn-paste').isVisible());
         await press('Escape');
         await p.waitForFunction(()=>!document.querySelector('dialog[open]'),null,{timeout:3000});
         assert.deepEqual(await lineup(),before,tab+' '+id+' changed the setup');
         assert.equal(await p.evaluate(()=>document.activeElement.id),id,tab+' '+id+' lost focus');
       }
       console.log('PASS dialog open, cancel, focus and setup',tab);
     }
     await press('Escape');assert.ok((await lineup()).at(-1));
   }
   console.log('PASS all controls',width,height);
 }
 await open('career');await tap(9);assert.equal((await lineup())[0],'title');
 await tap(1);assert.ok((await lineup()).at(-1));
 await click('#more-modes');await press('ArrowRight');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'crashrescuebtn');
 await tap(0);assert.ok(await p.locator('#rk-brief').isVisible());await tap(1);
 await tap(1);assert.ok((await lineup()).at(-1));
 await open('career');await click('#partybtn');assert.deepEqual(await lineup(),['title','bowling',false,'arcade',true]);
 const quit=async()=>{await press('Escape');await click('#exit-run');assert.equal((await lineup())[0],'title')};
 for(const [tab,path,mode] of [
  ['career',['#pick-day','#dailybtn'],'arcade'],['career',['#dispatchbtn','#dispatch [data-call]'],'safety'],
  ['arcade',['#pick-skill','#skill-start'],'safety'],['safety',['#circuitbtn','#tour-start'],'arcade'],
  ['career',['#carebtn','#risk-start'],'safety'],['arcade',['#pick-drill','#drillbtn'],'safety'],
  ['safety',['#mode-drive','#od-start'],'arcade'],['career',['#pick-chain','[data-chain=museum]'],'arcade']
 ]){
    await open(tab);for(const sel of path)await click(sel);
    const state=await lineup();console.log(path.join(' '),state);
    assert.equal(state[0],'aim');assert.equal(state[2],false);assert.equal(state[3],mode);assert.ok(state[4]);
    if(path[0]==='#pick-chain'){
      assert.equal(state[1],'museum');
      assert.equal(await p.evaluate(()=>FF.Mutators.suffix()),'+chain');
    }
    await quit();
    assert.equal(await p.evaluate(()=>FF.Mutators.has('chain')),false);
 }
 assert.deepEqual(errors,[]);console.log('PASS cross-tab starts and controller safety');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
