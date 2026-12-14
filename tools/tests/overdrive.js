// Play an actual opening run, then restore between-stage saves to exercise
// combinations that would otherwise need many playthroughs to reach.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {chromium}=require('playwright');
const key='ff-overdrive-stop-v1';
function checkpoint(n,seed='TOUR',retry=false){
  const actions=[];
  for(let i=1;i<=n;i++){
    if(i>1)actions.push(0);
    actions.push([12500,!retry||i!==n]);
  }
  return {seed,unlocked:['chiro'],actions};
}
// Find a real hand with both physics perks. A changed perk pool shouldn't
// force this browser test to depend on a particular shuffle.
async function featured(){
  const {seededRandom}=await import('../../src/modules/seeded-random.mjs');
  const source=['59l-terminal','59l2-risk','59l3-championship','59l4-overdrive']
    .map(name=>readFileSync(path.resolve(__dirname,'../../src',name+'.js'),'utf8')).join('\n');
  let saved;
  const od=runInNewContext(source+'\nOverdrive',{seededRandom,localStorage:{getItem:k=>k===key?JSON.stringify(saved):null}});
  for(let seed=1;seed<1500;seed++){
    saved=checkpoint(3,'TEST'+seed);
    const {shop}=od.deal(od.resume());
    if(['cartage','chiro'].every(k=>shop.some(c=>c.id===k&&!c.disabled)))return saved;
  }
  throw Error('No suitable two-perk hand');
}
(async()=>{
  const pair=await featured();
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(pathToFileURL(process.env.FF_TEST_HTML||path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=crown',{timeout:180000});
    await page.waitForFunction(()=>window.FF&&FF.G.state==='title',null,{timeout:180000});
    await page.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready});
    const click=selector=>page.evaluate(selector=>{
      const b=document.querySelector(selector);
      if(!b?.getClientRects().length||b.disabled)throw Error('No control '+selector);
      b.click();FF.advance(.08,60,false);
    },selector);
    const fit=async()=>assert.deepEqual(await page.locator('#circuit').evaluate(d=>d.open?[d,...d.querySelectorAll('button')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.innerText):['closed']),[]);
    const state=()=>page.evaluate(()=>[FF.G.state,FF.Circuit.leg,FF.course.id,FF.Circuit.lives,FF.Circuit.terminal,!!FF.run.style]);
    const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const restore=async record=>{
      await page.evaluate(([k,r])=>localStorage.setItem(k,JSON.stringify(r)),[key,record]);
      await click('#overdrivebtn');await fit();await click('#od-resume');
    };
    const quit=async()=>{await click('#settingsbtn');await click('#exit-run')};
    const scores=()=>page.evaluate(()=>['ff-circuit-v1','ff-course-records-v1','ff-safety-records-v1','ff-ghost-v1'].map(k=>localStorage.getItem(k)));
    await click('#more-modes');await click('#circuitbtn');await fit();await click('#overdrive-card');await fit();
    await click('#tour-back');assert.equal(await page.evaluate(()=>document.activeElement.id),'overdrive-card');
    await click('#tour-back');if(await page.isVisible('#mode-drawer'))await click('#mode-drawer .drawer-back');await click('#overdrivebtn');await page.fill('#od-seed','gofast');
    await click('#od-start');
    assert.deepEqual(await state(),['aim',1,'plaza',3,true,true]);
    const before=await scores();
    await click('#settingsbtn');
    assert.equal(await page.isVisible('#pm-restart'),false);
    assert.match(await page.locator('#tv-manifest').innerText(),/Overdrive/);
    await page.keyboard.press('Escape');
    const result=await page.evaluate(()=>{
      const {G,key}=FF,up=k=>key(k,'keyup');
      FF.advance(.3,60,false);key('Space');FF.advance(.1,60,false);
      G.charge=.83;up('Space');key('KeyR');up('KeyR');
      if(G.state!=='rolling')throw Error('Restarted in motion');
      key('ShiftLeft');
      let bailed=false,air=0,rebound=false;
      for(let i=0;i<3300&&G.state!=='report';i++){
        if(!bailed&&G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
          bailed=true;key('Space');up('Space');
        }
        if(G.state==='ragdoll'){
          air++;
          if(air===3)key('ArrowDown');
          if(air===18){up('ShiftLeft');key('Space')}
          if(!rebound&&FF.run.style.window>G.simT){up('Space');key('ShiftLeft');rebound=true}
        }
        FF.advance(1/60,60,false);
      }
      ['Space','ArrowDown','ShiftLeft'].forEach(up);
      if(G.state!=='report')throw Error('No report');
      return FF.Circuit.result;
    });
    assert.equal(result.hit,true);assert.equal(result.sum,result.score+result.bonus);
    assert.equal((await saved()).seed,'GOFAST');
    assert.equal(await page.isVisible('#againbtn'),false);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'tour-next');
    await page.keyboard.press('r');await fit();
    assert.equal(await page.locator('[data-od-route]').count(),2);
    assert.equal(await page.locator('.od-map').count(),1);
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.odRoute),'1');
    const perk=await page.locator('[data-od-buy]:enabled').first().getAttribute('data-od-buy');
    await click('[data-od-buy="'+perk+'"]');
    const snapshot=await saved();
    assert.equal(snapshot.actions.at(-1),perk);
    await click('#tour-back');await click('#coursesbtn');
    await click('#overdrivebtn');await fit();await click('#od-start');await fit();
    assert.deepEqual(await saved(),snapshot);
    await click('#od-resume');await fit();
    assert.ok(await page.locator('[data-od-buy="'+perk+'"]').isDisabled());
    await click('[data-od-route="1"]');
    assert.equal(await saved(),null);assert.equal(await page.evaluate(id=>FF.Circuit.has(id),perk),true);
    await quit();
    await restore(pair);await fit();
    for(const id of ['cartage','chiro'])await click('[data-od-buy="'+id+'"]');
    await click('[data-od-route="0"]');
    assert.ok(await page.evaluate(()=>FF.Circuit.has('chiro')&&FF.Circuit.has('cartage')));
    await quit();
    await restore(checkpoint(2,'GOFAST'));
    await click('#od-event');
    assert.equal((await saved()).actions.at(-1),null);
    assert.ok(await page.locator('#od-event').isDisabled());
    await click('#tour-back');await click('#tour-back');
    // Rental is a loan even for a player without any ride unlocks. It must
    // survive leaving the pit and must not replace the player's normal ride.
    const originalRide=await page.evaluate(()=>FF.Vehicles.current.id);
    await restore(checkpoint(2,'SWAP'));await fit();
    await click('#od-rent');
    assert.equal((await saved()).actions.at(-1),'@rent');
    assert.ok(await page.locator('#od-rent').isDisabled());
    await click('#tour-back');await click('#tour-back');
    await click('#overdrivebtn');await click('#od-resume');
    assert.ok(await page.locator('#od-rent').isDisabled());
    await click('[data-od-route="0"]');
    const loan=await page.evaluate(()=>[FF.Circuit.rentalRide,FF.Vehicles.current.id,FF.run.bossFx]);
    assert.ok(await page.evaluate(()=>FF.Vehicles.locked(FF.Vehicles.current.id,FF.Unlocks.stars(),false)==='stars'));
    assert.ok(loan[0]&&loan[0]!=='cart');assert.equal(loan[1],loan[0]);assert.equal(loan[2],null);
    await quit();
    assert.equal(await page.evaluate(()=>FF.Vehicles.current.id),originalRide);
    await restore(checkpoint(4));await fit();
    assert.equal(await page.locator('[data-od-route]').count(),1);
    await click('[data-od-route]');
    assert.deepEqual(await state(),['aim',5,'bowling',3,true,true]);
    const boss=await page.evaluate(()=>FF.run.bossFx);
    assert.ok(boss?.mod&&boss.name);
    await click('#settingsbtn');
    assert.ok((await page.locator('#pause-main').innerText()).toLowerCase().includes(boss.name.toLowerCase()));
    await click('#exit-run');
    await restore(checkpoint(5,'BOSS',true));
    assert.deepEqual(await state(),['aim',5,'bowling',2,true,true]);await quit();
    await restore(checkpoint(9));await fit();
    assert.match(await page.locator('[data-od-route]').innerText(),/Bulk Barn/);
    await click('[data-od-route]');
    assert.deepEqual(await state(),['aim',10,'barn',3,true,true]);await quit();
    await restore(checkpoint(10));await fit();
    assert.match(await page.locator('#tour-name').innerText(),/endless/i);
    await click('[data-od-route]');assert.equal((await state())[1],11);await quit();
    // This three-clear shop is from a real rules-3 route. It owns Timeshare
    // and Workplace Violation, adding five props to the replay.
    await restore({seed:'SR204',rules:3,unlocked:[],actions:[[5000,true,2,3,5,0],1,[5000,true,2,3,5,0],'timeshare','violation',0,[5000,true,2,3,5,0]]});
    await fit();
    assert.equal(await page.locator('.od-picks button').count(),3);
    if(process.env.FF_SHOTS)await page.screenshot({path:path.join(process.env.FF_SHOTS,'ultimate.png')});
    await click('[data-od-buy="!springboard"]');
    assert.equal((await saved()).actions.at(-1),'!springboard');
    assert.equal(await page.locator('.od-picks').count(),0);
    await fit();
    await click('[data-od-route="0"]');
    assert.deepEqual(await state(),['aim',4,'site',3,true,true]);
    const started=await page.evaluate(()=>{
      const {key,G}=FF;
      FF.advance(.2,60,false);key('Space');FF.advance(.1,60,false);
      G.charge=.8;key('Space','keyup');
      for(let n=0;n<2500&&G.state!=='report';n++){
        if(G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.65){
          key('Space');key('Space','keyup');
        }
        FF.advance(1/60,60,false);
      }
      return [G.state,FF.run.odKit.timeshare,FF.run.odKit.violation,FF.run.odKit.springboard,FF.run.huck];
    });
    assert.deepEqual(started,['report',1,1,1,true]);
    await click('#replaybtn');
    await page.evaluate(()=>FF.advance(.3,60,true));
    await page.keyboard.press('Escape');
    await click('#coursesbtn');
    assert.deepEqual(await scores(),before);
    assert.equal(await page.locator('#od-hud').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS Overdrive · live run, no retry, 320px, route/shop, checkpoint, events, perk effects enabled, boss, rematch, endless');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
