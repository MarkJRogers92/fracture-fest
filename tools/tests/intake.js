// Real arcade run, with keyboard input. Keep screenshots outside the repo.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async()=>{
 const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
   args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await page.addInitScript(()=>{
    localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:true,captions:true}));
    localStorage.setItem('ff-tutorial-v1','done');
  });
  await page.goto(await require('./game-origin.cjs')()+'?nointro&balanceSeed=intake',{timeout:160000});
  await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:150000});
  const shot=async label=>{
    if(process.env.FF_SHOTS)await page.screenshot({path:process.env.FF_SHOTS+'/'+label+'.jpg',quality:92,scale:'css'});
  };
  await page.evaluate(async()=>{
    FF.manualFrames=true;
    await document.fonts.ready;
    document.querySelector('[data-course=midway]').click();
    document.getElementById('startbtn').click();
    FF.AU.init();FF.SFX.load();
  });
  await page.waitForFunction(()=>FF.SFX.ready() && FF.AU.ctx.state==='running');
  const starts=await page.evaluate(async()=>{
    const {SFX,AU}=FF, meter=AU.ctx.createAnalyser(), samples=new Float32Array(2048);
    meter.fftSize=samples.length;AU.dry.connect(meter);
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    let peak=0;
    const calls=[], efforts=new Set(), history=[];
    const caption=document.getElementById('voice-caption');
    for(let i=0;i<74 && calls.length<17;i++){
      SFX.reset(); SFX.takeoff(.85);
      const [event,key]=SFX.reactions.at(-1) || [];
      if(event!=='launch')throw Error('missing launch');
      if(!caption.hidden){
        calls.push({start:i,key,text:caption.textContent});
        if(!i) for(let j=0;j<14;j++){
          await wait(21);meter.getFloatTimeDomainData(samples);
          for(const s of samples) peak=Math.max(peak,Math.abs(s));
        }
        history.push(JSON.parse(localStorage.getItem('ff-launch-v1')).at(-1));
      } else efforts.add(key);
    }
    SFX.reset();
    return {peak,calls,history,efforts:efforts.size,clear:caption.hidden};
  });
  assert.ok(starts.clear && starts.peak>.01);
  assert.equal(new Set(starts.calls.slice(0,16).map(c=>c.text)).size,16);
  assert.equal(starts.calls.length,17);
  assert.deepEqual(starts.calls.map(c=>c.key),starts.history);
  assert.ok(starts.efforts>=4);
  for(let i=1;i<17;i++) {
    const gap=starts.calls[i].start-starts.calls[i-1].start;
    assert.ok(gap>=2 && gap<=4);
    assert.notEqual(starts.calls[i].key,starts.calls[i-1].key);
  }
  console.log('Launches',starts.calls.at(-1).start+1,'calls',starts.calls.length,'peak',starts.peak,'efforts',starts.efforts);
  await page.evaluate(()=>{
    const {key,G,cart,course}=FF;
    const step=s=>FF.advance(s,60,false);
    step(.2);key('Space');step(.5);G.charge=.98;key('Space','keyup');key('ArrowDown');
    let bailed=false;
    for(let i=0;i<2400&&G.state!=='report';i++){
      if(!bailed && G.state==='rolling' && cart.translation().z>course.lip-.8){
        key('Space');key('Space','keyup');bailed=true;key('ShiftLeft');
      }
      if(bailed&&G.state==='ragdoll'&&G.releaseT>.56){key('ShiftLeft','keyup');key('ArrowDown','keyup')}
      step(1/60);
    }
    key('ShiftLeft','keyup');key('ArrowDown','keyup');FF.advance(.1,60,true);
  });
  await page.waitForSelector('.case-stamp .rstamp',{timeout:10000});
  await page.waitForTimeout(450);
  for(const [width,height] of [[1280,720],[1460,842],[390,844],[320,568],[568,320],[844,390],[768,1024]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{document.querySelector('.case-file .paper').scrollTop=0;FF.advance(.07,30,true)});
    await page.waitForTimeout(150);
    const info=await page.evaluate(()=>{
      const el=q=>document.querySelector('.case-file '+q), paper=el('.paper'), box=q=>el(q).getBoundingClientRect();
      const score=el('.totals .big').textContent;
      return {overflow:paper.scrollWidth-paper.clientWidth,top:paper.scrollTop,repeat:el('.case-best').textContent.includes(score),
        header:box('.case-brand').right<=box('.rstamp').left, visible:box('.report-actions').bottom<=box('.paper').bottom+1,
        folds:[...paper.querySelectorAll('.case-fold')].map(d=>d.open),
        text:paper.innerText.length};
    });
    console.log(width,height,JSON.stringify(info));await shot('report-'+width);
    assert.ok(info.overflow<=1 && info.top===0 && !info.repeat && info.header && info.visible);
    assert.deepEqual(info.folds,[false,false]);
  }
  await page.setViewportSize({width:1280,height:720});
  await page.click('#case-score summary');await page.waitForTimeout(150);
  assert.ok(await page.locator('#case-score .lane-score').first().isVisible());
  await shot('ledger');
  await page.click('#case-score summary');
  await page.click('.case-scan');await page.waitForTimeout(150);
  assert.ok(await page.locator('#case-chart[open] .inj').isVisible());
  assert.equal(await page.evaluate(()=>document.activeElement.closest('details')?.id),'case-chart');
  await shot('chart');
  await page.press('#case-chart summary','Enter');
  await page.click('#hh-read');await page.click('#hh-close');
  await page.click('#againbtn');
  assert.equal(await page.evaluate(()=>FF.G.state),'aim');
  assert.deepEqual(errors,[]);
  console.log('PASS intake, chart, score details, Gazette, retry and launch rotation');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
