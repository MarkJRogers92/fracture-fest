// Real launch, landing and key events. Test a tap too brief for the physics polling interval.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    p.on('pageerror', e=>{errors.push(e.message);console.error(e.stack)});
    await p.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality:'performance',rider:'classic',motion:true}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href + '?nointro&balanceSeed=bounce',{timeout:180000});
    await p.waitForFunction(()=>window.FF && FF.G.state==='title',null,{timeout:180000});
    await p.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready;});
    const shot=async name=>{
      if(!process.env.FF_SHOTS)return;
      await p.evaluate(()=>FF.advance(1/60,60,true));
      await p.screenshot({path:path.join(process.env.FF_SHOTS,name+'.jpg'),quality:90,timeout:90000});
    };
    await shot('title');
    const land=()=>p.evaluate(()=>{
      const step=t=>FF.advance(t,60,false);
      const g=FF.G;
      if (g.state==='title')document.getElementById('startbtn').click();
      step(.32);
      FF.key('Space');step(.12);g.charge=.86;FF.key('Space','keyup');
      FF.key('ShiftLeft');
      for(let i=0;i<1250 && g.state!=='report';i++){
        if (g.state==='rolling' && FF.cart.translation().z>FF.course.lip-.7) {
          FF.key('Space'); FF.key('Space','keyup');
        }
        step(1/60);
        if(!document.getElementById('bounce-coach').hidden)break;
      }
      const cue=document.getElementById('bounce-coach'),r=cue.getBoundingClientRect();
      return [g.state,cue.innerText.toLowerCase(),r.width>0 && r.left>=0 && r.right<=innerWidth,FF.run.style.rebounds];
    });
    const held=await land();
    console.log('Bounce window opened',held);
    assert.equal(held[0],'ragdoll');
    assert.match(held[1],/tap space/);assert.ok(held[2]);assert.equal(held[3],0);
    await p.evaluate(()=>{FF.key('ShiftLeft','keyup');FF.advance(1/60,60,false)});
    assert.match(await p.textContent('#bounce-action'),/Tap Space/);
    await shot('rebound');
    const after=await p.evaluate(()=>{
      FF.key('ArrowRight');FF.key('Space');FF.key('Space','keyup');FF.key('ArrowRight','keyup');
      FF.advance(.25,60,false);
      return [FF.run.style.rebounds,FF.run.style.moves.includes('rebound'),document.getElementById('bounce-coach').hidden,FF.run.aftertouch.roll?.label];
    });
    assert.deepEqual(after,[1,true,true,'right'],'a directional tap between physics steps must keep its aim');
    await p.setViewportSize({width:375,height:667});
    await p.evaluate(()=>{FF.key('KeyR');FF.key('KeyR','keyup')});
    const again=await land();
    assert.ok(again[2]);assert.equal(again[3],0);
    await p.evaluate(()=>{FF.advance(45,60,false)});
    assert.equal(await p.evaluate(()=>FF.G.state),'report');
    assert.match(await p.textContent('.report-note'),/Tap Space/);
    assert.equal(await p.evaluate(()=>FF.run.style.rebounds),0);
    assert.ok(await p.isVisible('.banter-note'));
    await shot('report');
    await p.evaluate(()=>document.getElementById('coursesbtn').click());
    assert.ok(await p.isHidden('#bounce-coach'));
    await shot('phone');
    await p.evaluate(()=>document.querySelector('[data-course=bowling]').click());
    await p.setViewportSize({width:1280,height:720});
    await p.evaluate(()=>{FF.advance(.3,60,false);document.getElementById('startbtn').click();FF.advance(.74,60,false)});
    await shot('lanes');
    assert.deepEqual(errors,[]);
    console.log('PASS. Space impact bounce, aim direction, meter, reset, missed bounce advice, banter and return to picker.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
