// A real take. Check that leaving a booking cannot reroll the job, and
// neither a replay nor the R key can pay it a second time.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
   const errors=[];
   p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
   await p.addInitScript(()=>{
     localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:true}));
     localStorage.setItem('ff-mutators-v1','["moon"]');
     localStorage.setItem('ff-tutorial-v1','done');
   });
   await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=studio',{timeout:150000});
   await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
   await p.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;FF.advance(.1,60,false);FF.Studio.open()});
   const shot=async name=>{
     if(process.env.FF_STUDIO_SHOTS){
       await p.evaluate(()=>FF.advance(0,60,true));
       await p.screenshot({path:path.join(process.env.FF_STUDIO_SHOTS,name+'.jpg'),quality:85,timeout:60000});
     }
   };
   const click=s=>p.locator(s).click({timeout:30000});
   const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ff-studio-v1')));
   const fit=()=>p.evaluate(()=>{const e=document.getElementById('production');return e.scrollWidth<=e.clientWidth+1});
   await shot('pitch');
   await click('[data-season]');
   assert.equal(await p.locator('[data-bid]').count(),2);
   assert.ok(await fit());await shot('jobs');
   await click('.sc-tabs [data-tab=crew]');
   assert.ok(await fit());await shot('crew');
   await click('[data-hire="3"]');
   assert.equal((await data()).tour.cash,13700);
   await click('[data-roll]');
   const launch=await p.evaluate(()=>{
     FF.key('KeyR');FF.key('KeyR','keyup');
     return [FF.Studio.active,FF.G.state,FF.course.id,FF.run.name,FF.Mutators.active(),!!FF.run.style];
   });
   assert.deepEqual(launch,[true,'aim','plaza','Maxine Steel',[],true]);
   await shot('onset');
   await p.evaluate(()=>{document.getElementById('settingsbtn').click();document.getElementById('exit-run').click()});
   assert.deepEqual(await p.evaluate(()=>[FF.G.state,FF.Studio.active,FF.Mutators.active()]),['title',false,['moon']]);
   await p.evaluate(()=>FF.Studio.open());
   assert.match(await p.innerText('#production'),/Resume shoot/);
   await click('[data-roll]');
   const filmed=await p.evaluate(()=>{
     const key=FF.key,step=t=>FF.advance(t,60,false);
     step(.35);key('Space');step(.7);key('Space','keyup');
     key('KeyR');key('KeyR','keyup');
     if(FF.G.state!=='rolling')throw Error('R restarted a booking');
     for(let i=0;i<2500&&FF.G.state!=='report';i++){
       if(FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.65){key('Space');key('Space','keyup')}
       step(1/60);
     }
     return [FF.G.state,FF.run.maxAir,FF.run.name,FF.Studio.active,!!document.getElementById('double-take')];
   });
   console.log(filmed);
   assert.deepEqual(filmed.slice(2),['Maxine Steel',true,false]);
   assert.ok(filmed[1]>=.7);assert.equal(filmed[0],'report');
   const bank=await data();
   assert.equal(bank.tour.day,2);assert.equal(bank.tour.sold,1);assert.equal(bank.tour.cast[3].wear,0);
   await shot('receipt');
   await click('#replaybtn');
   assert.equal(await p.evaluate(()=>FF.Replay.active),true);
   await click('#replay-back');assert.deepEqual(await data(),bank);
   await p.evaluate(()=>{FF.Studio.finish(999999);FF.key('KeyR');FF.key('KeyR','keyup')});
   assert.deepEqual(await data(),bank);
   assert.deepEqual(await p.evaluate(()=>[FF.G.state,FF.Studio.visible,FF.Studio.active,FF.Mutators.active()]),['title',true,false,['moon']]);
   await p.setViewportSize({width:320,height:606});assert.ok(await fit());await shot('mobile');
   await p.setViewportSize({width:1280,height:720});await shot('wide');
   await click('#production [data-close]');
   await p.evaluate(()=>{
      const s=JSON.parse(localStorage.getItem('ff-studio-v1'));
      s.tour.day=8;s.tour.rep=6;
      localStorage.setItem('ff-studio-v1',JSON.stringify(s));
      FF.Studio.open();
   });
   await click('#production [data-roll]');
   await p.evaluate(()=>{
     FF.advance(.3,60,false);FF.key('Space');FF.advance(.7,60,false);FF.key('Space','keyup');
     for(let i=0;i<2300&&FF.G.state!=='report';i++)FF.advance(1/60,60,false);
   });
   const end=await data();
   assert.ok(end.tour.ending);assert.equal(end.films,1);
   await click('#sc-next');await shot('recap');
   await click('#production [data-season]');
   const next=await data();
   assert.equal(next.tour.day,1);assert.equal(next.reels,end.reels);
   assert.deepEqual(errors,[]);
   console.log('PASS studio • crew, booking, exit/resume, launch, settlement, retry and preference restoration');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
