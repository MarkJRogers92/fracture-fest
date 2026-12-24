// Check the current title on every viewport, then exercise off-menu games separately.
const legacyMode=require('./legacy-modes.cjs');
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
 const select=async tab=>tab==='safety'?legacyMode(p,'safety'):click('[data-mode='+tab+']');
 const lineup=()=>p.evaluate(()=>[FF.G.state,FF.course.id,FF.Career.viewing,FF.mode,document.getElementById('mode-drawer').hidden]);
 const dialogs={
   chain:'mode-brief',studio:'production',drive:'circuit',circuit:'circuit',book:'stunt-school',rescue:'rk-brief',
   dispatch:'dispatch',care:'circuit',iron:'mode-brief',party:'party-night',ghost:'party-night',
   drill:'mode-brief',skill:'mode-brief',hall:'ff-hall',tv:'tv-studio'
 };
 if(!process.env.FF_STARTS_ONLY)for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[375,667],[667,375],[1280,720]]){
   await p.setViewportSize({width,height});
   for(const tab of ['arcade','career','safety']){
     await select(tab);
     const layout=await p.evaluate(()=>{
       const items=[...document.querySelectorAll('#mode-picker button')].filter(b=>b.getClientRects().length);
       const bad=items.filter(e=>{const r=e.getBoundingClientRect();return r.height<39||r.width<39||!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||e.scrollWidth>e.clientWidth+1});
       return {tabs:items.map(b=>b.dataset.mode||b.id), bad:bad.map(b=>b.id||b.textContent),
         hidden:!document.querySelector('#mode-drawer button').getClientRects().length,
         start:!!document.getElementById('startbtn').getClientRects().length};
     });
     assert.deepEqual(layout,{tabs:['arcade','tab-overdrive','career','party-open'],bad:[],hidden:true,start:true},width+' '+tab+' '+JSON.stringify(layout));
     if(width===390){
       const before=await lineup();
       for(const [id,target] of Object.entries(dialogs)){
         await p.focus('#startbtn');
         await legacyMode(p,id);
         assert.equal(await p.evaluate(()=>document.querySelector('dialog[open]')?.id),target,tab+' '+id);
         if(id==='chain'){
           const cards=p.locator('#chain-menu [data-chain]');
           assert.deepEqual(await cards.evaluateAll(items=>items.map(b=>b.dataset.chain)),
             ['site','scrapyard','lodge','museum','superstore','studio']);
           assert.equal(await p.evaluate(()=>document.activeElement.dataset.chain),'site');
           assert.equal(await cards.evaluateAll(items=>items.every(b=>{
             const r=b.getBoundingClientRect();
             return r.height>=39&&b.scrollWidth<=b.clientWidth+1&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
           })),true,'every event is reachable');
         }
         if(id==='iron')assert.equal(await p.locator('#ironbtn').count(),0);
         if(id==='ghost')assert.ok(await p.locator('#pn-paste').isVisible());
         await press('Escape');
         await p.waitForFunction(()=>!document.querySelector('dialog[open]'),null,{timeout:3000});
         assert.deepEqual(await lineup(),before,tab+' '+id+' changed the setup');
         assert.ok(await p.evaluate(()=>document.activeElement.matches('button:enabled') && document.activeElement.getClientRects().length>0),tab+' '+id+' lost focus');
       }
       console.log('PASS dialog open, cancel, focus and setup',tab);
     }
     assert.ok((await lineup()).at(-1));
   }
   console.log('PASS all controls',width,height);
 }
 // Real controller routes for the current title. Start, open a dialog and return with B.
 const quit=async()=>{await press('Escape');await click('#exit-run');assert.equal((await lineup())[0],'title')};
 await select('career');await tap(9);assert.equal((await lineup())[0],'aim');await quit();
 await select('arcade');await p.focus('#tab-overdrive');await tap(0);
 assert.ok(await p.isVisible('#circuit'));await tap(1);
 assert.equal(await p.isVisible('#circuit'),false);
 await p.focus('#party-open');await tap(0);assert.ok(await p.isVisible('#party-night'));await tap(1);
 assert.equal(await p.isVisible('#party-night'),false);
 await select('career');await legacyMode(p,'lanes');assert.deepEqual(await lineup(),['title','bowling',false,'arcade',true]);
 for(const [tab,entry,target,mode] of [
  ['career','arcade','#daily-home #dailybtn','arcade'],['career','dispatch','#dispatch [data-call]','safety'],
  ['arcade','skill','#skill-start','safety'],['safety','circuit','#tour-start','arcade'],
  ['career','care','#risk-start','safety'],['arcade','drill','#drillbtn','safety'],
  ['safety','drive','#od-start','arcade'],['career','chain','#chain-menu [data-chain=museum]','arcade']
 ]){
    await select(tab);
    if(entry==='arcade')await select('arcade');else await legacyMode(p,entry);
    await click(target);
    const state=await lineup();console.log(entry,state);
    assert.equal(state[0],'aim');assert.equal(state[2],false);assert.equal(state[3],mode);assert.ok(state[4]);
    if(entry==='chain'){
      assert.equal(state[1],'museum');
      assert.equal(await p.evaluate(()=>FF.Mutators.suffix()),'+chain');
    }
    await quit();
    assert.equal(await p.evaluate(()=>FF.Mutators.has('chain')),false);
 }
 assert.deepEqual(errors,[]);console.log('PASS cross-tab starts and controller safety');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
