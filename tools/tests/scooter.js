// Check the new ride on a fresh save, its controls and its complete crash.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH,
    args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      if (sessionStorage.scooterSeed) return;
      sessionStorage.scooterSeed = '1';
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality:'performance',rider:'classic',motion:true,volume:0}));
    });
    const file = path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'));
    await page.goto(pathToFileURL(file).href + '?nointro&balanceSeed=scooter', {waitUntil:'domcontentloaded',timeout:180000});
    await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, {timeout:180000});
    if (process.env.FF_SCOOTER_SHOT) {
      await page.evaluate(() => {
        FF.manualFrames = true;
        FF.chooseRide('scooter');
        FF.advance(.05,60,false);
        const p=FF.cart.translation(), c=FF.camera;
        c.clearViewOffset(); c.fov=40; c.position.set(p.x+2.6,p.y+1.3,p.z+2.5);
        c.lookAt(p.x,p.y+0.65,p.z); c.updateProjectionMatrix();
        FF.renderer.render(FF.scene,c);
      });
      const hide=await page.addStyleTag({content:'body > :not(#c) {visibility:hidden!important}'});
      await page.screenshot({path:process.env.FF_SCOOTER_SHOT});
      await hide.evaluate(e=>e.remove());
    }
    const result = await page.evaluate(() => {
      const f = window.FF;
      f.manualFrames = true;
      const free = !f.Vehicles.locked('scooter',0,false);
      const safety = f.Vehicles.locked('scooter',0,true);
      f.chooseRide('scooter');
      const ride = f.Vehicles.current;
      const visible = ride.show.every(o=>o.visible);
      const wheels = ride.wheels.length;
      const colliderCount = f.Vehicles.colliders().length;
      const a=f.Vehicles.handhold(1,new f.THREE.Vector3());
      const b=f.Vehicles.handhold(-1,new f.THREE.Vector3());
      const grips = [a.x,b.x,a.y,b.y,a.z,b.z];
      document.getElementById('startbtn').click();
      f.advance(.2,60,false);
      f.key('Space');
      for (let i=0;i<90 && f.G.charge<.95;i++) f.advance(1/60,60,false);
      f.key('Space','keyup');
      // A load press during the downhill roll activates the one-use battery boost.
      f.advance(.12,60,false);
      const initial = f.G.state;
      const v0 = f.cart.linvel(), speed0 = Math.hypot(v0.x,v0.z);
      f.key('ShiftLeft');
      f.Vehicles.signatureStep(1/60);
      const v1 = f.cart.linvel(), speed1 = Math.hypot(v1.x,v1.z);
      const move = f.run.rideMove?.title;
      f.key('ShiftLeft','keyup');
      let bailed=false;
      for(let i=0;i<500 && f.G.state==='rolling';i++){
        f.advance(1/30,30,false);
        const cue=document.getElementById('huckCue');
        if(!bailed && !cue.hidden && !cue.classList.contains('bail-soon')){
          f.key('Space');f.advance(1/30,30,false);f.key('Space','keyup');bailed=true;
        }
      }
      for(let i=0;i<1500 && f.G.state!=='report';i++) f.advance(1/30,30,false);
      return {free,safety,visible,wheels,colliderCount,grips,initial,speed0,speed1,move,bailed,state:f.G.state,ride:f.Vehicles.current.id};
    });
    assert.equal(result.free,true);
    assert.equal(result.safety,'safety');
    assert.equal(result.visible,true);
    assert.equal(result.wheels,3);
    assert.ok(result.colliderCount>=6);
    assert.ok(result.grips[0]>0 && result.grips[1]<0 && result.grips[2]===result.grips[3]);
    assert.equal(result.initial,'rolling');
    assert.equal(result.move,'ELECTRIC SURGE');
    assert.ok(result.speed1>result.speed0);
    assert.equal(result.ride,'scooter');
    assert.equal(result.state,'report');
    assert.deepEqual(errors,[]);
    console.log('PASS scooter',JSON.stringify(result));
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
