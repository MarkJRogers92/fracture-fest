// Actual launches, contacts, score bookkeeping and replay integrity on the
// two indoor 1.90 courses. FF_SHOTS selects an existing capture directory.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1024,height:576}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:true}));
    });
    const url=pathToFileURL(path.resolve(process.env.FF_TEST_HTML||path.resolve(__dirname,'../../index.html')));
    url.search='?nointro&balanceSeed=parks';
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.FF,null,{timeout:120000});
    for(const id of ['trampoline','furniture']){
      const setup=await page.evaluate(id=>{
        FF.manualFrames=true;
        const click=id=>document.getElementById(id).click();
        click('venue-change');
        document.querySelector('[data-course="'+id+'"]').click();
        FF.advance(.2,60,false);
        const card=document.getElementById('ticket-scene').dataset.art;
        click('scout-open');
        document.getElementById('scout-next').click();
        FF.advance(.15,60,true);
        return {course:FF.course.id,card,stage:!!FF.Safety.stage(id),goals:FF.courseChallenges[id].length};
      },id);
      assert.deepEqual(setup,{course:id,card:id,stage:false,goals:3});
      if(process.env.FF_SHOTS)await page.screenshot({path:path.join(process.env.FF_SHOTS,id+'-scout.png')});
      await page.keyboard.press('Escape');
      const data=await page.evaluate(id=>{
        const wait=(s,fps=60)=>FF.advance(s,fps,false);
        const click=id=>document.getElementById(id).click();
        const cases=FF.courseGroup.children.filter(p=>/^Bookcase \d+$/.test(p.name));
        const poses=()=>cases.flatMap(p=>p.position.toArray());
        const out={cases:cases.length,runs:[]};
        let ready;
        function launch(power,side){
          click(FF.G.state==='title'?'startbtn':'againbtn');wait(.45);
          ready=poses();
          const idle=FF.run.parkBonus;
          if(side){FF.key('ArrowLeft');wait(.1666);FF.key('ArrowLeft','keyup');}
          FF.key('Space');wait(1/60);FF.G.charge=power;FF.key('Space','keyup');
          let pressed=false,rise=0;
          for(let i=0;i<2100 && FF.G.state!=='report';i++){
            const fps=FF.G.state==='rolling'?120:40;
            wait(1/fps,fps);
            if(!pressed && FF.G.state==='rolling' && FF.cart.translation().z>-4.2){
              FF.key('Space');FF.key('Space','keyup');pressed=true;
            }
            if(FF.G.state==='ragdoll'&&FF.run.boosts)rise=Math.max(rise,FF.RB.chest.linvel().y);
          }
          const {score,huck,bedCount,bedMask,boosts,banks,stacks,loose,chairs,nap,parkBonus}=FF.run;
          out.runs.push({power,side,idle,state:FF.G.state,score,huck,rise,bedCount,bedMask,boosts,banks,stacks,loose,chairs,nap,parkBonus});
        }
        launch(.75,false);
        launch(.76,true);
        for(const p of [.9,.64,.81,.92,.69]){
          launch(p,false);
          if(id==='trampoline'?out.runs.some(x=>x.boosts>=2):out.runs.some(x=>x.stacks>=2))break;
        }
        out.before=[FF.run.score,FF.run.parkBonus];
        click('replaybtn');
        FF.Replay.seek(FF.Replay.span[1]);
        FF.Replay.seek(0);
        out.rewindError=Math.max(0,...poses().map((v,i)=>Math.abs(v-ready[i])));
        FF.Replay.close();
        out.after=[FF.run.score,FF.run.parkBonus];
        click('coursesbtn');wait(.1);
        return out;
      },id);
      console.log(id,JSON.stringify(data));
      assert.deepEqual(errors,[]);
      assert.deepEqual(data.before,data.after);
      assert.ok(data.rewindError<.02);
      assert.equal(data.cases,id==='trampoline'?0:4);
      for(const r of data.runs){
        assert.equal(r.state,'report');
        assert.equal(r.idle,0);
        assert.ok(Number.isFinite(r.score)&&r.score>=r.parkBonus);
        assert.equal(r.bedCount,r.bedMask.toString(2).split('1').length-1);
        assert.ok(r.boosts<=5 && r.bedCount<=r.boosts);
        const jumps=225*r.bedCount*(r.bedCount+1)+200*(r.boosts-r.bedCount);
        const stock=500*r.stacks*(r.stacks+1)+175*r.loose+800*r.chairs+1800*r.nap;
        assert.equal(r.parkBonus,jumps+stock);
      }
      if(id==='trampoline')assert.ok(data.runs.some(r=>r.huck&&r.rise>4&&r.boosts>=2));
      else assert.ok(data.runs.some(r=>r.huck&&r.stacks>=2));
    }
    console.log('PASS Orbit and Flat Pack');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
