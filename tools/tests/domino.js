// Send the cart into a real Freight Yard stack. Check one-shot physics,
// the chain payout, replay and a restart with a fresh stack.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({viewport:{width:720,height:420}});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await p.addInitScript(()=>localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'})));
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=domino',{timeout:180000});
    await p.waitForFunction(()=>window.FF,null,{timeout:180000});
    const data=await p.evaluate(()=>{
      FF.manualFrames=true;
      const click=id=>document.getElementById(id).click(), step=t=>FF.advance(t,60,false);
      document.querySelector('[data-course="loading-dock"]').click();
      click('startbtn');step(.25);
      FF.key('Space');step(.1);FF.key('Space','keyup');step(.16);
      FF.cart.setTranslation({x:.15,y:.02,z:5.35},true);
      FF.cart.setLinvel({x:0,y:0,z:20},true);
      step(.5);
      const start={...FF.run.smashChain},wrecks=FF.run.wrecks, scattered=FF.run.scattered;
      step(45);
      const should=FF.run.score;
      const recap=[...document.querySelectorAll('#case-score .lane-score')].map(p=>p.textContent).find(t=>t.includes('Domino'));
      click('replaybtn'); FF.Replay.seek(0); FF.Replay.seek(FF.Replay.span[1]); FF.Replay.close();
      const delta=FF.run.score-should;
      click('againbtn');step(.25);
      return {start,wrecks,scattered,recap,delta,retry:[FF.run.wrecks,FF.run.scattered,FF.run.smashChain]};
    });
    console.log(JSON.stringify(data));
    assert.ok(data.wrecks>=2 && data.scattered>0);
    assert.equal(data.start.best,data.wrecks);
    const extras=Array.from({length:data.wrecks},(_,i)=>Math.min(i,4)*250);
    assert.equal(data.start.points,extras.reduce((a,b)=>a+b,0));
    assert.match(data.recap,/Domino/);
    assert.equal(data.delta,0);
    assert.deepEqual(data.retry,[0,0,null]);
    assert.deepEqual(errors,[]);
    console.log('PASS domino chain, scatter, report, replay, retry');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
