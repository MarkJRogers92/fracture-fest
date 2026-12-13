// Integrated controller and title pass, including a fractional desktop scale,
// automatic render resolution, illustrated routes and import recovery.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const url=await require('./game-origin.cjs')()+'?nointro&balanceSeed=premiere';
 const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1.5});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
  await p.addInitScript(()=>{
    if(location.protocol==='about:')return;
    if(!localStorage.getItem('ff-settings-v1'))localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'adaptive',rider:'classic',motion:true}));
    localStorage.setItem('ff-tutorial-v1','done');
  });
  await p.goto(url,{timeout:180000});
  await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:120000});
  await p.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;FF.advance(.5,30,true)});
  const snap=async id=>{
    if(process.env.FF_SHOTS)await p.screenshot({path:path.join(process.env.FF_SHOTS,'2-'+id+'.jpg'),quality:84,scale:'css',timeout:60000})
  };
  const click=async s=>p.locator(s).click({timeout:15000});
  await snap('title');
  assert.equal(await p.locator('button[data-course] svg.venue').count(),26);
  await click('#more-modes');await snap('shows');
  for(const [id,api] of [['companybtn','Studio'],['multiplayerbtn','Party']]){
    await click('#'+id);
    assert.equal(await p.evaluate(k=>FF[k].visible,api),true);
    await snap(api);
    await p.keyboard.press('Escape');
    await p.waitForFunction(k=>!FF[k].visible,api,{timeout:5000});
    if(await p.locator('#mode-drawer').isVisible())await click('#mode-drawer .drawer-back');
    await click('#more-modes');
  }
  await click('#mode-drawer .drawer-back');
  await p.setViewportSize({width:375,height:740});
  await click('[data-mode="safety"]');await snap('safety');
  {
    await click('#save-feature');await snap('rescue');await p.keyboard.press('Escape');
  }
  await click('[data-mode="arcade"]');await click('#more-modes');await snap('phone-modes');
  await click('#mode-drawer .drawer-back');await click('#venue-change');await snap('venues');
  await click('#venue-jump');await snap('new-venues');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.course),'superstore');
  await click('[data-course="wedding"]');await snap('wedding');
  await click('#startbtn');
  const sizes=await p.evaluate(()=>{
    FF.advance(.3,30,true);FF.key('Space');FF.advance(.6,30,false);FF.key('Space','keyup');
    const ratio=()=>document.querySelector('#c').width;
    const initial=ratio();for(let i=0;i<100;i++)FF.AutoVideo.sample(40);
    const during=ratio();FF.AutoVideo.boundary('adaptive');return [initial,during,ratio()];
  });
  assert.ok(sizes[0]===sizes[1]&&sizes[2]<sizes[1],sizes.join(','));
  console.log('PASS quality boundary',sizes);
  await p.evaluate(()=>{localStorage.setItem('ff-probe','old');const s=FF.SaveFile.collect();s.keys['ff-probe']='new';FF.SaveFile.apply(s)});
  await p.waitForEvent('domcontentloaded',{timeout:60000});
  await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:120000});
  await p.evaluate(()=>{FF.manualFrames=true;document.getElementById('save-recover').click()});
  const data=await p.evaluate(()=>[localStorage.getItem('ff-probe'),document.getElementById('save-recover').hidden,document.getElementById('save-replace').disabled,document.getElementById('save-msg').textContent]);
  assert.deepEqual(data.slice(0,3),['new',false,false]);assert.match(data[3],/restores/);
  await Promise.all([p.waitForEvent('domcontentloaded',{timeout:120000}),p.evaluate(()=>{document.getElementById('save-replace').click()})]);
  await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
  assert.equal(await p.evaluate(()=>localStorage.getItem('ff-probe')),'old');
  assert.deepEqual(errors,[]);console.log('PASS 26 venues, artwork, launchers, adaptive quality and import recovery');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
