// Hold at touchdown long enough to hear the actual MP3, then skip to the report.
// An injected chart fixture makes the repeat test independent of physics.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH,
    args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({viewport:{width:375,height:667},hasTouch:true,isMobile:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',volume:45,rider:'classic',captions:true}));
    });
    await page.goto(await require('./game-origin.cjs')()+'?nointro&balanceSeed=voice',{timeout:180000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:150000});
    await page.evaluate(()=>{
      FF.manualFrames=true;
      document.getElementById('startbtn').click();
      FF.AU.init();FF.SFX.load();
    });
    await page.waitForFunction(()=>FF.SFX.loaded()===53 && FF.AU.ctx.state==='running');
    const result=await page.evaluate(async()=>{
      const {AU,SFX,Banter,G}=FF;
      const step=()=>FF.advance(1/60,60,false);
      const caption=document.getElementById('voice-caption');
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      const meter=AU.ctx.createAnalyser();meter.fftSize=2048;AU.dry.connect(meter);
      const samples=new Float32Array(meter.fftSize);
      FF.advance(.3,60,false); FF.key('Space'); G.charge=.5; FF.key('Space','keyup');
      for(let i=0;i<3000 && G.state!=='settle';i++)step();
      if(G.state!=='settle')throw Error(G.state);
      // The accelerated run can still be playing an impact, or end in a KO.
      if(!Banter.landingActive()){
        SFX.endLines();
        await wait(200);
        if(!Banter.landingActive())SFX.settle(FF.run,false);
      }
      for(let i=0;i<60 && !Banter.landingActive();i++)await wait(50);
      const line=caption.textContent;
      const pa=!!SFX.announce();
      let peak=0;
      for(let i=0;i<12;i++){
        await wait(25);meter.getFloatTimeDomainData(samples);
        for(const v of samples)peak=Math.max(peak,Math.abs(v));
      }
      for(let i=0;i<300 && G.state!=='report';i++)step();
      const printed=document.querySelector('.banter-note q')?.textContent;
      const after=caption.textContent;
      const kept=Banter.landingActive();
      document.getElementById('againbtn').click();
      await wait(1600);
      return {line,pa,peak,printed,after,kept,state:G.state,reads:Banter.voiced.length,playing:Banter.landingActive()};
    });
    console.log(result);
    assert.ok(result.line && result.peak>.01);
    assert.equal(result.pa,false);
    assert.equal(result.after,'');
    assert.equal(result.line,result.printed);
    assert.equal(result.reads,1);
    assert.equal(result.kept,true);
    assert.equal(result.playing,false);
    assert.equal(result.state,'aim');
    assert.deepEqual(errors,[]);
    console.log('PASS landing audio, caption, report continuation, PA exclusion and retry');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
