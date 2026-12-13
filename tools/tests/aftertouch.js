// Exercise the real Rapier contacts. Tap between frames, including during hit stop.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    for (const mobile of [false, true]) {
      const p = await browser.newPage(mobile ? { isMobile:true, hasTouch:true, viewport:{width:390,height:844} }
                                            : { viewport:{width:1280,height:720} });
      const errors = [];
      p.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
      await p.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({quality:'performance',rider:'classic',motion:true}));
        localStorage.setItem('ff-tutorial-v1', 'done');
      });
      await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=bounce',{timeout:180000});
      await p.waitForFunction(()=>window.FF && FF.G.state==='title',null,{timeout:180000});
      await p.evaluate(async()=>{ FF.manualFrames=true; await document.fonts.ready; });
      const launch = (held=false) => p.evaluate(held => {
        const g=FF.G, step=t=>FF.advance(t,60,false);
        if(g.state==='title')document.getElementById('startbtn').click();
        else { FF.key('KeyR'); FF.key('KeyR','keyup'); }
        step(.32);
        FF.key('Space');step(.12);g.charge=.86;FF.key('Space','keyup');
        let steering=false;
        for(let i=0;i<1200 && g.state!=='report';i++){
          if(g.state==='rolling' && FF.cart.translation().z>FF.course.lip-.7){
            FF.key('Space'); FF.key('Space','keyup');
          }
          if(held && !steering && g.state==='ragdoll' && g.releaseT>.9){ steering=true;FF.key('KeyW'); }
          step(1/60);
          if(!document.getElementById('aftertouch').hidden) return FF.run.aftertouch.left;
        }
        throw Error('Missed aftertouch prompt, '+g.state);
      },held);
      const fit = async () => {
        const result=await p.evaluate(()=>{
          const box=id=>document.getElementById(id).getBoundingClientRect();
          const roll=box('aftertouch'),bounce=box('bounce-coach');
          const controls=[...document.querySelectorAll('[data-drive]')].map(b=>b.getBoundingClientRect());
          const visible=r=>r.width>0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
          const overlaps=r=>controls.some(b=>b.width && b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top);
          return [visible(roll),visible(bounce),roll.top>=bounce.bottom,!overlaps(roll),!overlaps(bounce)];
        });
        assert.deepEqual(result,[true,true,true,true,true],JSON.stringify(p.viewportSize()));
      };
      const step=t=>p.evaluate(t=>FF.advance(t,60,false),t);
      const read=()=>p.evaluate(()=>FF.run.aftertouch);
      const shot=async name=>{
        if(!process.env.FF_SHOTS)return;
        await p.evaluate(()=>FF.advance(1/60,60,true));
        await p.screenshot({path:path.join(process.env.FF_SHOTS,name+'.png'),timeout:90000});
      };
      assert.equal(await launch(),2);
      await fit();
      await shot(mobile?'aftertouch-mobile':'aftertouch');
      if(mobile){
        for(const viewport of [{width:320,height:568},{width:568,height:320},{width:844,height:390},{width:390,height:844}]){
          await p.setViewportSize(viewport);
          await fit();
        }
        await p.locator('[data-drive="ArrowRight"]').tap({timeout:30000});
        await step(.05);
        const t=await read();
        assert.equal(t.left,1);
        assert.equal(t.roll.label,'right');
        await p.locator('#touch-brake').tap({timeout:30000});
        await step(.1);
        assert.equal(await p.evaluate(()=>FF.run.style.rebounds),1);
        assert.deepEqual(errors,[]);
        console.log('PASS touch roll, rebound, portrait and landscape cue clearance');
        await p.close();
        continue;
      }
      // A release before a single simulation step must still roll once.
      await p.keyboard.press('ArrowUp');
      await step(.15);
      assert.equal((await read()).left,1);
      await p.keyboard.press('KeyS');
      await step(.05);
      assert.equal((await read()).left,1,'Recovery blocks key mashing');
      const first=await p.evaluate(()=>{
        const r=FF.run.aftertouch.roll;
        while(FF.G.simT-r.start<.84) FF.advance(1/60,60,false);
        const pos=FF.RB.pelvis.translation();
        return [(pos.x-r.x)*r.dx+(pos.z-r.z)*r.dz,FF.run.aftertouch.hits];
      });
      assert.ok(first[0]>.8,'The rider moved in the requested direction');
      assert.equal(first[1],1,'Only one follow-up counts per roll');
      await p.keyboard.press('KeyW');
      await step(.1);
      assert.equal((await read()).left,0);
      await step(1.5);
      await p.keyboard.press('KeyA');
      await step(40);
      const run=await read();
      assert.equal(run.left,0);
      assert.ok(run.hits<=2 && run.points===250*(run.hits+run.banks));
      assert.equal(await p.evaluate(()=>FF.G.state),'report');
      await p.locator('#case-score > summary').click();
      assert.match(await p.innerText('#case-score .case-ledger'),/Aftertouch · 2 rolls/i);
      assert.ok(await p.isHidden('#aftertouch'));
      await shot('aftertouch-report');
      console.log('PASS directional physics, two rolls, follow-ups and report',run.hits,run.points);
      assert.equal(await launch(true),2);
      await step(.22);
      assert.equal((await read()).left,2,'Held steering is not a new tap');
      await p.keyboard.up('w');
      await p.keyboard.press('ArrowLeft');
      await p.keyboard.press('Shift');
      await step(.12);
      assert.deepEqual(await p.evaluate(()=>[FF.run.aftertouch.left,FF.run.style.rebounds]),[2,1]);
      assert.equal(await launch(),2);
      // Feed one real gamepad polling frame. Hold the stick through the cooldown.
      await p.evaluate(()=>{
        const pad={mapping:'standard',axes:[-1,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        navigator.getGamepads=()=>{FF.manualFrames=true;return [pad]};
        FF.manualFrames=false;
      });
      await p.waitForFunction(()=>FF.manualFrames,null,{timeout:60000});
      await step(2);
      const pad=await read();
      assert.equal(pad.left,1);
      assert.equal(pad.roll.label,'left');
      await step(40);
      const modes=await p.evaluate(()=>{
        const choose=selector=>document.querySelector(selector).click();
        const quit=()=>{ choose('#settingsbtn'); choose('#exit-run'); };
        const enabled=()=>FF.G.state==='aim' && !!FF.run.aftertouch;
        choose('#coursesbtn'); choose('[data-mode="safety"]'); choose('#startbtn');
        const safety=FF.mode==='safety' && !enabled();
        quit(); choose('[data-mode="arcade"]'); choose('#dailybtn');
        const daily=!!FF.Daily.active && !enabled();
        quit(); choose('#practice-open'); choose('#schoolbtn'); choose('#stunt-school [data-stunt="rebound"]'); choose('[data-practice]');
        const lesson=FF.StuntSchool.current==='rebound' && !enabled();
        quit(); choose('[data-course="bowling"]'); choose('[data-bowlers="2"]');
        const party=FF.G.state==='aim' && !enabled();
        quit(); choose('#overdrivebtn'); choose('#od-start');
        const overdrive=FF.Circuit.overdrive && enabled();
        return {safety,daily,lesson,party,overdrive};
      });
      assert.deepEqual(modes,{safety:true,daily:true,lesson:true,party:true,overdrive:true});
      assert.deepEqual(errors,[]);
      console.log('PASS held input, Shift priority, stick flick and mode isolation');
      await p.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
