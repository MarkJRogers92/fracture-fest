// Exercise real local turns, locked dressing and a round trip with a sampled link.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  await page.addInitScript(()=>{
    localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',motion:true,quality:'performance'}));
    localStorage.setItem('ff-mutators-v1','["moon"]');
    localStorage.setItem('ff-tutorial-v1','done');
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=trick-a',{timeout:180000});
  await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:180000});
  await page.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;FF.advance(.1,60,false)});
  async function shot(name){
    if(!process.env.FF_SHOTS)return;
    await page.screenshot({path:path.join(process.env.FF_SHOTS,'party-'+name+'.jpg'),quality:82});
  }
  const click=sel=>page.locator(sel).click({timeout:30000});
  const launch=()=>page.evaluate(()=>{
    const step=n=>FF.advance(n,60,false),key=FF.key;
    if(FF.G.state!=='aim')throw Error('Not aiming, '+FF.G.state);
    key('KeyR');key('KeyR','keyup');
    step(.15);key('Space');step(.66);key('Space','keyup');
    key('ArrowDown');
    for(let i=0;i<2600&&FF.G.state!=='report';i++){
      if(FF.G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.65){key('Space');key('Space','keyup');key('ArrowDown','keyup')}
      step(1/60);
    }
    key('ArrowDown','keyup');
    return [FF.G.state,FF.Party.match.round.turn,FF.Party.match.done];
  });
  const open=async id=>{
    await page.evaluate(()=>FF.Party.open());
    await click('[data-mode-party="'+id+'"]');
    await click('#pn-play');
  };
  await page.evaluate(()=>FF.Party.open());
  await shot('menu');
  await click('#pn-more');assert.equal(await page.innerText('#pn-count'),'3');
  await click('#pn-less');await click('[data-mode-party="horse"]');await click('#pn-play');await click('#pn-go');
  assert.deepEqual(await launch(),['report',1,false]);
  assert.match(await page.innerText('.pn-board'),/Set the target/);
  await click('#againbtn');await shot('next');await click('#pn-go');
  assert.deepEqual(await launch(),['report',2,false]);
  assert.deepEqual(await page.evaluate(()=>FF.Party.match.players.map(p=>p.letters)),[0,0]);
  await click('#againbtn');assert.equal(await page.evaluate(()=>FF.Party.match.round.order[0]),1);
  await click('#pn-back');
  console.log('PASS H.O.R.S.E. and turn protection');
  await open('auction');
  await click('#pn-private');await click('#pn-minus');await click('#pn-lock');
  await click('#pn-private');await click('#pn-lock');
  await click('#pn-go');await launch();await click('#againbtn');await click('#pn-go');
  assert.deepEqual(await launch(),['report',2,true]);
  await shot('auction');await click('#coursesbtn');
  console.log('PASS Auction');
  await open('sabotage');
  await page.selectOption('#pn-trap-0','wet');
  await click('#pn-set');assert.match(await page.innerText('#pn-error'),/one slot/);
  await page.selectOption('#pn-trap-1','none');
  await click('#pn-set');await click('#pn-go');
  assert.deepEqual(await page.evaluate(()=>Object.values(FF.run.dress.layout)),['wet','none','carts']);
  await launch();await click('#coursesbtn');
  console.log('PASS Sabotage');
  await open('ghost');await launch();await click('#pn-send');
  const link=new URL(await page.inputValue('#pn-link'));
  assert.equal(link.origin+link.pathname,'https://markjrogers92.github.io/fracture-fest/');
  const {hash}=link;
  assert.match(hash,/^#ffghost=plaza/);assert.ok(hash.length>100&&hash.length<1400);
  await click('#pn-back');await click('#coursesbtn');
  await page.evaluate(hash=>FF.Party.invite(hash),hash);
  await click('#pn-race');
  assert.ok(await page.evaluate(()=>FF.Party.match.race.points.length>20));
  await launch();await click('#coursesbtn');
  assert.deepEqual(await page.evaluate(()=>[FF.Party.active,FF.course.id,FF.Mutators.active(),localStorage.getItem('ff-hall-v1'),localStorage.getItem('ff-ghost-v1')]),[false,'plaza',['moon'],null,null]);
  console.log('PASS Ghost Battle, saved settings and solo records');
  await open('cup');
  assert.deepEqual(await page.evaluate(()=>FF.Party.match.events.slice().sort()),['auction','horse','sabotage']);
  // Use actual contacts on a random set of courses. All three types must
  // award points, rotate the opener and end on the same scoreboard.
  for(let heat=1;heat<=3;heat++){
    const type=await page.evaluate(()=>FF.Party.match.round.type);
    if(type==='auction')for(let i=0;i<2;i++){await click('#pn-private');await click('#pn-lock')}
    for(let i=0;i<2;i++){
      if(type==='sabotage')await click('#pn-set');
      await click('#pn-go');
      const result=await launch();
      assert.deepEqual(result,['report',i+1,i===1&&heat===3]);
      if(!result[2])await click('#againbtn');
    }
  }
  const final=await page.evaluate(()=>({venues:FF.Party.match.history,pts:FF.Party.match.players.map(p=>p.points)}));
  assert.equal(new Set(final.venues).size,3);
  assert.ok(final.pts.every(v=>v>=0&&v<=9)&&final.pts.some(v=>v>0));
  await shot('cup');
  await click('#coursesbtn');
  console.log('PASS full House Cup',final);
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
