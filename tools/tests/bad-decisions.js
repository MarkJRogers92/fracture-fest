// Exercise actual phone controls, including a fresh recipient with no tutorial save.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const newPhone=()=>browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  let p=await newPhone();
  const errors=[];p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
  await p.addInitScript(()=>{
    if(location.protocol==="about:") return;
    localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
    if(!location.hash)localStorage.setItem('ff-tutorial-v1','done');
  });
  const url=pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=bad';
  async function load(hash=''){
   await p.goto(url+hash,{timeout:120000});
   await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:90000});
   await p.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;FF.advance(.2,60,false)});
  }
  const shot=async name=>{
   if(!process.env.FF_SHOTS)return;
   await p.evaluate(()=>FF.advance(0,60,true));
   await p.screenshot({path:path.join(process.env.FF_SHOTS,name+'.jpg'),quality:84,timeout:45000});
  };
  await load();
  const click=q=>p.locator(q).click({timeout:12000});
  await click('#more-modes');await click('#hh-open');await shot('hall');
  assert.equal(await p.locator('.hh-item').count(),12);
  await click('[data-tab="moves"]');assert.equal(await p.locator('.hh-item').count(),7);
  await click('#hh-close');await click('#mode-drawer .drawer-back');await click('#venue-change');
  await p.evaluate(()=>FF.Themes.set(true,false));await shot('gallery');
  await click('[data-course="plaza"]');
  await click('#startbtn');await shot('after-hours');
  const launch=()=>p.evaluate(()=>{
    const step=t=>FF.advance(t,60,false),key=FF.key,up=k=>key(k,'keyup');
    step(.1);key('Space');step(.7);up('Space');key('ArrowDown');
    let airborne=false;
    for(let i=0;i<2200&&FF.G.state!=='report';i++){
      if(!airborne&&FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.7){
        key('Space');up('Space');airborne=true;key('ShiftLeft');
      }
      if(airborne&&FF.G.state==="ragdoll"&&FF.G.releaseT>.56){up('ShiftLeft');up('ArrowDown')}
      step(1/60);
    }
    up('ArrowDown');up('ShiftLeft');
    return {state:FF.G.state,damage:FF.run.property?.total,steps:FF.run.freestyle?.moves,finales:FF.run.finales,
      result:document.querySelector('.hh-result')?.textContent,tries:FF.Hall.challenge?.tries};
  });
  const first=await launch();console.log(first);assert.equal(first.state,'report');assert.ok(first.steps.includes('wheelie'));assert.ok(first.steps.includes('vault'));assert.ok(first.steps.includes('grab'));
  await shot('result');await click('#hh-read');assert.ok(await p.locator('.hh-news').count());assert.match(await p.innerText('#ff-hall main'),/1 run ·/);assert.match(await p.innerText('#ff-hall main'),/Checkered Scarf/);await shot('gazette');await click('#hh-close');
  await click('#hh-share');await shot('challenge');
  const url2=new URL(await p.inputValue('#hh-url'));assert.equal(url2.origin+url2.pathname,'https://markjrogers92.github.io/fracture-fest/');
  const {hash}=url2;
  assert.ok(await p.evaluate(h=>FF.Hall.parse(h).goal>0,hash));
  await click('#hh-kind');
  const bill=await p.evaluate(()=>FF.Hall.parse(new URL(document.querySelector('#hh-url').value).hash));
  assert.equal(bill.kind,'bill');assert.equal(bill.goal,first.damage);
  await click('#hh-close');await click('#coursesbtn');
  // Use a second profile. No sender settings, tutorial completion, or previous
  // report history should leak into the fresh recipient's first invitation.
  await p.close();
  p=await newPhone();
  p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
  await p.addInitScript(()=>{
   if(location.protocol==='about:')return;
   localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
   localStorage.setItem('ff-mutators-v1','["moon"]');
  });
  await load(hash);
  assert.deepEqual(await p.evaluate(()=>[FF.Mutators.active(),FF.Themes.on,localStorage.getItem('ff-hall-v1')]),[['moon'],false,null]);
  await click('#hh-play');
  const data=await p.evaluate(()=>[FF.G.state,FF.course.id,FF.Themes.on,FF.Mutators.active(),FF.Hall.challenge.tries]);
  assert.deepEqual(data,['aim','plaza',true,[],0]);
  const second=await launch();console.log(second);assert.equal(second.tries,1);assert.match(second.result,/Challenge won|Try 1/);
  await click('#coursesbtn');assert.deepEqual(await p.evaluate(()=>[FF.Hall.challenge,FF.Themes.on,FF.Mutators.active(),JSON.parse(localStorage.getItem('ff-mutators-v1'))]),[null,false,['moon'],['moon']]);
  await p.evaluate(()=>{localStorage.setItem('ff-overdrive-stop-v1','{"seed":"OLD"}');FF.Hall.invite('#ff190='+btoa(JSON.stringify(['tour','FF90',[],2,3,0,12500])).replace(/=+$/,''))});
  await click('#hh-play');assert.match(await p.innerText('#hh-status'),/checkpoint/);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ff-overdrive-stop-v1')).seed),'OLD');
  await p.evaluate(()=>localStorage.removeItem('ff-overdrive-stop-v1'));await click('#hh-play');
  assert.deepEqual(await p.evaluate(()=>[FF.Circuit.overdriveRoute.seed,FF.G.state,FF.Circuit.leg]),['FF90','aim',1]);
  assert.deepEqual(errors,[]);console.log('PASS Hall, movement, score and route links, recipient settings, checkpoint safety');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
