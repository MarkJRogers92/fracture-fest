// A real push, brace, landing and report, followed by controlled record checks.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=rescue',{timeout:150000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:150000});
    await page.evaluate(()=>{FF.manualFrames=true; FF.advance(1,60,false);});
    const shot=async name=>{
      if (!process.env.FF_GOAL_SHOTS) return;
      await page.evaluate(()=>{ FF.advance(.1,30,false);FF.advance(1/60,60,true); });
      await page.screenshot({path:path.join(process.env.FF_GOAL_SHOTS,name+'.jpg'),quality:86,timeout:60000});
    };
    await shot('home');
    await page.click('#venue-change');
    const visible=await page.locator('#course-picker button:visible').count();
    assert.ok(visible >= 25);
    assert.equal(visible,await page.locator('#course-picker .course[data-course]:not([hidden]):enabled').count());
    await shot('gallery');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'venue-change');
    assert.equal(await page.evaluate(visible=>{
      const first=FF.courseGroup, startId=FF.course.id;
      const next=document.querySelector('#next-track');
      const visited=new Set();
      for (let i=0;i<visible;i++) {
        visited.add(FF.course.id);
        const previous=FF.courseGroup;
        next.click();
        if(previous.parent || !FF.courseGroup.parent || FF.cachedCourses.length>3) return false;
        if(i===2 && FF.cachedCourses.includes(startId)) return false;
      }
      return visited.size===visible && FF.course.id===startId && FF.courseGroup!==first &&
        !first.parent && FF.courseGroup.children.length>0 && FF.cachedCourses.at(-1)===startId;
    },visible),true);
    await page.click('#more-modes'); await shot('modes');
    await page.click('#mode-drawer .drawer-back');
    await page.click('[data-mode=safety]'); await shot('trials');
    await page.click('#startbtn'); await shot('aim');
    const original=await page.evaluate(()=>{
      const {G,key,advance}=FF, get=id=>document.getElementById(id);
      const {x,z,lane}=FF.SafetyMat.current;
      advance(.4,60,false);
      const power=FF.SafetyMat.power();
      key('Space');
      for(let i=0;i<90 && G.charge<(power[0]+power[1])/2;i++)advance(1/60,60,false);
      key('Space','keyup'); advance(1/60,60,false);
      const armed=get('rescue-strip').dataset.phase;
      let pressed=false;
      const cues=new Set();
      for (let step=0;step<2200 && G.state!=='report';step++){
        if(G.state==='ragdoll' && FF.Aerial.airborne()){
          if(!pressed && FF.Aerial.landIn()<.20){key('Space');pressed=true;}
          cues.add(G.landPhase);
        }
        advance(1/60,60,false);
      }
      key('Space','keyup');
      return {x,z,lane,state:G.state,armed,cues:[...cues],report:get('report').innerText.slice(0,520),
        trigger:FF.run.rescue?.trigger,streak:FF.Rescue.streak};
    });
    console.log(JSON.stringify(original));
    assert.equal(original.armed,'armed');
    assert.ok(original.cues.includes('brace'));
    assert.equal(original.state,'report');
    assert.match(original.report,/Gold push/i);
    assert.ok(original.trigger>0);
    await shot('result');
    await page.click('#same-mat');
    assert.deepEqual(await page.evaluate(()=>[FF.SafetyMat.current.x,FF.SafetyMat.current.z,FF.SafetyMat.current.lane,FF.G.state]),
      [original.x,original.z,original.lane,'aim']);
    const fail=await page.evaluate(()=>{
      const {G,run,advance}=FF;
      run.concussion=2;
      G.furthestZ=FF.Safety.stage(FF.course.id).checkpoint;
      const recorded=[];
      for(const recorder of [FF.Ghost,FF.Replay]){
        const old=recorder.finish;
        recorder.finish=score=>{recorded.push(score);return old(score);};
      }
      advance(.2,60,false);
      const hud=document.getElementById('safety-condition').textContent;
      G.reportPending=true;advance(1/30,30,false);
      return [hud,recorded,FF.Rescue.streak];
    });
    assert.deepEqual(fail,['Severe injury',[0,0],0]);
    await page.click('#againbtn');
    assert.notEqual(await page.evaluate(()=>FF.SafetyMat.current.lane),original.lane);
    assert.deepEqual(errors,[]);
    console.log('PASS Rescue, retry lanes, failed records and scene caching');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1);});
