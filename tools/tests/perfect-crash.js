// Exercise a real steering and Load history. A retake must not farm any progress.
const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const {chromium}=require('playwright');
const origin=require('./game-origin.cjs');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:1280,height:720}});
    p.setDefaultTimeout(120000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
    await p.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',volume:0,motion:false}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await p.goto((process.env.FF_TEST_URL||await origin())+'?nointro&balanceSeed=perfect');
    await p.waitForFunction(()=>window.FF&&!FF.G.splash);
    await p.evaluate(()=>{
      FF.manualFrames=true;
      const step=(n=1)=>FF.advance(n/60,60,false);
      const key=(code,up=false)=>FF.key(code,up?'keyup':'keydown');
      const until=cond=>{for(let i=0;i<2400;i++){if(cond())return;step()}throw Error('Timed out in '+FF.G.state)};
      const bail=()=>{const c=document.getElementById('huckCue');until(()=>!c.hidden&&!c.classList.contains('bail-soon'));key('Space');key('Space',true);};
      const end=()=>{until(()=>FF.G.state==='report');FF.advance(.05,60,true)};
      window.takeTest={step,key,until,bail,end};
      document.querySelector('#startbtn').click();step(10);key('ArrowLeft');step(3);key('ArrowLeft',true);
      key('Space');step();FF.G.charge=.73;key('Space',true);
      window.first={yaw:FF.G.aimYaw,charge:FF.G.charge,frames:[]};
      key('ShiftLeft');key('ArrowRight');
      const cue=document.getElementById('huckCue');
      while(FF.G.state==='rolling'&&first.frames.length<300&&(cue.hidden||cue.classList.contains('bail-soon'))){
        if(first.frames.length===9)key('ArrowRight',true);
        if(first.frames.length===20)key('ShiftLeft',true);
        step();
        first.frames.push({t:FF.G.simT,...FF.cart.translation()});
      }
      bail();end();
    });
    const shot=async name=>{ if(process.env.FF_SHOTS)await p.screenshot({path:process.env.FF_SHOTS+'/'+name+'.png',animations:'disabled'}) };
    await shot('scored');
    const saves=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('ff-')).map(k=>[k,localStorage[k]])));
    const original=await saves();
    assert.ok(JSON.parse(original['ff-rider-goals-v1']).classic&1);
    assert.ok(await p.isVisible('#retake-bail'));
    for (let i=0;i<2;i++) {
      await p.click('#retake-bail');
      const resumed=await p.evaluate(()=>{
        const t=FF.G.simT,p=FF.cart.translation(),r=first.frames.find(f=>Math.abs(f.t-t)<1e-5);
        const result={state:FF.G.state,t,dist:r?Math.hypot(r.x-p.x,r.y-p.y,r.z-p.z):Infinity,yaw:FF.G.aimYaw-first.yaw};
        const {step,key,bail,end}=takeTest;
        bail();step(30);key('ShiftLeft');step(30);key('ShiftLeft',true);end();return result;
      });
      console.log('handover',resumed);
      assert.equal(resumed.state,'rolling');assert.ok(resumed.t>0 && resumed.dist<.001);assert.equal(resumed.yaw,0);
      const later=await saves();
      assert.deepEqual(Object.keys({...original,...later}).filter(k=>original[k]!==later[k]),[]);
      assert.match(await p.innerText('#report'),/practice points/i);
      await shot('practice');
    }
    await p.click('#match-launch');
    const matched=await p.evaluate(()=>{
      const {step,key}=takeTest;step(4);key('Space');step(5);key('Space',true);step();
      return [FF.G.charge,FF.G.aimYaw-first.yaw,FF.G.state];
    });
    assert.deepEqual(matched,[.73,0,'rolling']);
    await p.evaluate(()=>{takeTest.bail();takeTest.end()});
    assert.ok(await p.isVisible('#replaybtn'));
    await p.click('#coursesbtn');
    await p.click('#rider-change');await p.click('#cast-goals');
    assert.match(await p.innerText('#cast-tasks'),/✓ Bail on orange/);
    await p.click('[data-rider=zero]');assert.match(await p.innerText('#cast-tasks'),/Tilt County Fair/);
    await shot('goals');
    await p.setViewportSize({width:320,height:568});await shot('compact');
    await p.click('#roster-back');await legacyMode(p,'safety');await p.click('#startbtn');
    await p.evaluate(()=>{const {step,key,end}=takeTest;step();key('Space');step(32);key('Space',true);end()});
    assert.equal(await p.locator('#retake-bail').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS retake, scoring isolation, matched launch, rider goals and Safety gating');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
