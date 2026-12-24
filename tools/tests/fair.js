// County Fair wheel, bell lanes and clean retries.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1024,height:720}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:false,volume:0}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML||path.join(__dirname,'../../index.html'))).href+'?nointro&balanceSeed=fair',{timeout:180000});
    await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
    if(process.env.FF_FAIR_SHOT){
      await page.evaluate(()=>{FF.manualFrames=true;document.querySelector('[data-mode=arcade]').click();document.querySelector('[data-course=midway]').click();FF.advance(.1,60,false);document.getElementById('startbtn').click();FF.advance(.5,60,true);});
      await page.screenshot({path:process.env.FF_FAIR_SHOT});
      await page.evaluate(()=>{document.getElementById("settingsbtn").click();document.getElementById("exit-run").click();FF.advance(.1,60,false);});
    }
    const result=await page.evaluate(()=>{
      FF.manualFrames=true;
      const step=t=>FF.advance(t,60,false);
      const click=id=>document.getElementById(id).click();
      const select=()=>{document.querySelector('[data-mode=arcade]').click();document.querySelector('[data-course=midway]').click();step(.1);click('startbtn');step(.1);};
      select();
      FF.key('Space');step(.82);FF.key('Space','keyup');
      for(let i=0;i<60&&FF.G.state==='launch';i++)step(1/60);
      const course=FF.course.id,run=FF.run,states=[];
      const wheel=()=>{let found;FF.world.forEachRigidBody(b=>{const p=b.translation();if(Math.abs(p.x-9)<.01&&Math.abs(p.y-8.7)<.01&&Math.abs(p.z-21)<.01)found=b;});return found;};
      const w=wheel();
      const q=w?.rotation();step(.3);const q2=w?.rotation();
      for(const x of [-2.42,2.42]){
        FF.cart.setTranslation({x,y:.75,z:7.5},true);
        FF.course.step(1/120);
        states.push([run.trip.bells||0,run.trip.score]);
      }
      FF.course.step(1/120);const repeat=run.trip.bells;
      click('settingsbtn');click('exit-run');step(.1);
      select();const reset=FF.run.trip.bells||0;
      // A side bail can send the rider and cart into different lanes.
      // After setting the launch, use only normal controls and simulation.
      // Aim straight and split the lanes with the rightward bail.
      FF.key('Space');step(3/60);FF.G.charge=.55;FF.key('Space','keyup');
      const cue=document.getElementById('huckCue');
      for(let i=0;i<245&&FF.G.state==='rolling'&&(cue.hidden||cue.classList.contains('bail-soon'));i++)step(1/60);
      FF.key('ArrowRight');FF.key('Space');FF.key('Space','keyup');step(2/60);FF.key('ArrowRight','keyup');
      for(let i=0;i<256 && FF.run.trip.bells!==2;i++)step(1/60);
      const natural=FF.run.trip.bells;
      return {course,natural,wheel:!!w,turn:q&&q2?Math.abs(q.z-q2.z):0,states,repeat,reset};
    });
    console.log(result);
    assert.equal(result.course,'midway');assert.ok(result.wheel&&result.turn>0,'wheel rotates');
    assert.equal(result.states[0][0],1);assert.equal(result.states[1][0],2);
    assert.ok(result.states[1][1]-result.states[0][1]>=2100,'double bell bonus');
    assert.equal(result.natural,2,'double bonus reachable with a real side bail');
    assert.equal(result.repeat,2);assert.equal(result.reset,0);
    assert.deepEqual(errors,[]);console.log('PASS County Fair wheel, bell lanes, bonus and reset');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
