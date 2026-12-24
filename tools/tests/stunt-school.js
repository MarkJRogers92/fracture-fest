// Exercise real focus navigation, normal scoring and retries, including two nested dialogs.
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const mobile=!!process.env.SCHOOL_TOUCH;
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({arcadeControls:'advanced',quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-stunts-v1','["tuck"]');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=school',{timeout:180000});
    await page.waitForFunction(()=>window.FF&&FF.G.state==='title',null,{timeout:180000});
    await page.evaluate(()=>{FF.manualFrames=true});
    const click=selector=>page.locator(selector).click({timeout:10000});
    const key=k=>page.keyboard.press(k);
    const checkFocus=sel=>page.waitForFunction(sel=>document.activeElement.matches(sel),sel,{timeout:3000});
    const shot=async name=>{if(process.env.SCHOOL_SHOTS)await page.screenshot({path:path.join(process.env.SCHOOL_SHOTS,name+'.png')})};
    const fit=async()=>{
      const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('#stunt-school,#stunt-school button')).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.tagName+' '+el.textContent.slice(0,32)));
      assert.deepEqual(overflow,[],'No horizontal overflow');
    };
    const select=id=>'#stunt-school [data-stunt="'+id+'"]';
    if(mobile){
      const tap=sel=>page.locator(sel).tap({timeout:12000});
      await tap('#schoolbtn');await fit();await shot('school-touch');
      assert.match(await page.innerText('.school-book'),/Tap Slam alone.*Tap Bounce on impact/);
      await tap(select('aftershock'));await fit();
      assert.match(await page.innerText('.school-detail'),/Crashdown → Rebound/);
      assert.match(await page.innerText('.school-detail'),/tap Slam once/);
      await tap('[data-school-back]');
      await tap(select('firework'));await fit();
      assert.match(await page.innerText('.school-detail'),/hold Pose with no direction/);
      assert.match(await page.innerText('.school-detail'),/tap Bounce .*within 0.65 s/);
      await shot('school-touch-firework');
      await tap('[data-practice]');
      const session=await page.context().newCDPSession(page);
      const down=async sel=>{
        const b=await page.locator(sel).boundingBox();
        assert.ok(b,sel+' is visible');
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
      };
      const up=()=>session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      const step=s=>page.evaluate(s=>FF.advance(s,60,false),s);
      const until=what=>page.evaluate(what=>{
        for(let i=0;i<900;i++){
          const t=FF.run.style;
          if(what==='lip'?FF.cart.translation().z>=FF.course.lip-.6:
             what==='air'?FF.G.state==='ragdoll':
             what==='impact'?t.window>FF.G.simT:t.moves.includes(what))return;
          FF.advance(1/60,60,false);
        }
        throw Error(what+' missing, state '+FF.G.state+', moves '+FF.run.style.moves);
      },what);
      await step(.1);
      await down('#touch-action');await step(.75);await up();
      assert.ok(await page.isHidden('#touch-brake'),'no load step before a bail');
      assert.equal(await page.innerText('#touch-action'),'Bail');
      await until('lip');await down('#touch-action');await up();
      await until('air');await until('eject');
      await down('#touch-brake');await until('star');await up();
      await until('impact');assert.match(await page.innerText('#touch-action'),/Bounce/i);
      assert.match(await page.innerText('#touch-brake'),/Pose/i);
      await down('#touch-action');await step(.15);await up();await until('rebound');
      assert.equal(await page.evaluate(()=>FF.run.style.signature),'firework');
      assert.equal(await page.evaluate(()=>FF.Style.progress().firework),0);
      await page.evaluate(()=>{
        for(let i=0;i<400&&FF.G.state!=='report';i++)FF.advance(.15,60,false);
      });
      assert.equal(await page.evaluate(()=>FF.Style.progress().firework),1);
      assert.match(await page.innerText('.school-result'),/Lesson complete/);
      await tap('#coursesbtn');
      await tap('#schoolbtn');await tap(select('aftershock'));await tap('[data-practice]');
      await step(.1);
      await down('#touch-action');await step(.75);await up();
      await until('lip');await down('#touch-action');await up();await until('air');await step(.7);
      assert.equal(await page.innerText('#touch-action'),'Slam');
      assert.match(await page.innerText('#drop-guide'),/Tap Slam alone/);
      await down('#touch-action');
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
      await step(.05);
      assert.equal(await page.evaluate(()=>!!FF.run.crashdown),false,'A canceled touch is not a slam');
      await down('#touch-action');await step(.05);await up();await until('impact');
      assert.ok(await page.isVisible('#touch-action.bounce-lit'));
      assert.equal(await page.innerText('#touch-action'),'Bounce!');
      assert.equal(await page.innerText('#touch-brake'),'Pose');
      await down('#touch-action');await up();await until('rebound');
      assert.equal(await page.evaluate(()=>FF.run.style.signature),'aftershock');
      await page.evaluate(()=>{
        for(let i=0;i<400&&FF.G.state!=='report';i++)FF.advance(.15,60,false);
      });
      assert.equal(await page.evaluate(()=>FF.Style.progress().aftershock),1);
      assert.match(await page.innerText('.school-result'),/Lesson complete/);
      await tap('#dropbtn');assert.match(await page.innerText('#replay-mode'),/Aftershock/);
      await tap('#replay-back');assert.ok(await page.isVisible('#againbtn'));
      // At Freight Yard the empty cart can knock down the cartons and
      // award a bonus bounce while the rider is still well above the floor.
      await tap('#coursesbtn');await tap('#venue-change');await tap('[data-course="loading-dock"]');
      await tap('#startbtn');await page.evaluate(()=>FF.Arrival.skip());await step(.3);
      await down('#touch-action');await step(.85);await up();
      await until('lip');await down('#touch-action');await step(1/60);await up();
      await until('air');await step(.5);
      assert.equal(await page.innerText('#touch-action'),'Slam');
      await until('impact');
      assert.ok(await page.evaluate(()=>FF.RB.chest.translation().y>4),'The cart earned a bounce before the landing');
      assert.ok(await page.isHidden('#drop-guide'));
      assert.equal(await page.innerText('#touch-action'),'Bounce!');
      assert.equal(await page.innerText('#touch-brake'),'Pose');
      await down('#touch-action');await up();await until('rebound');await step(.15);
      assert.equal(await page.evaluate(()=>!!FF.run.crashdown||FF.scene.getObjectByName('Crashdown target').visible),false);
      assert.deepEqual(errors,[]);
      console.log('PASS touch Firework and Aftershock, canceled touch, impact bounce, replay and bonus bounce priority');
      return;
    }
    assert.ok(await page.isVisible('#schoolbtn'),'Stunt Book is directly on the Arcade screen');
    await page.focus('#schoolbtn');
    await key('Enter');
    await checkFocus('[data-school-back]');
    assert.equal(await page.locator('#stunt-school .stunt-entry').count(),21);
    assert.equal(await page.locator('.school-track > i').count(),21);
    assert.match(await page.innerText(select('tuck')),/Bronze/);
    await key('ArrowDown');await checkFocus('.stunt-entry');
    await key('Enter');await checkFocus('[data-school-back]');
    await key('Escape');await checkFocus('.stunt-entry');
    await fit();await shot('school');
    await page.setViewportSize({width:320,height:568});await fit();await shot('school-se');
    await click(select('aftershock'));await fit();await shot('school-se-aftershock');
    assert.match(await page.innerText('.school-detail'),/tap Space once/);
    assert.match(await page.innerText('.school-detail'),/tap Space .*within 0.65 s/);
    await key('Escape');await checkFocus(select('aftershock'));
    await click(select('firework'));await fit();
    assert.match(await page.innerText('.school-detail'),/hold Shift with no direction/);
    assert.match(await page.innerText('.school-detail'),/tap Space .*within 0.65 s/);
    await shot('school-se-firework');
    await key('Escape');await checkFocus(select('firework'));
    await page.setViewportSize({width:1280,height:720});
    await click(select('eject'));
    await key('Tab');await checkFocus('[data-practice]');
    await key('Enter');
    await page.evaluate(()=>FF.advance(.1,60,false));
    assert.deepEqual(await page.evaluate(()=>[FF.G.state,FF.StuntSchool.current,FF.course.id]),['aim','eject','plaza']);
    assert.match(await page.innerText('#style-line'),/Ejector/i);
    await key('Escape');await click('#pm-school');
    await click(select('rebound'));
    assert.equal(await page.locator('[data-practice]').count(),0);
    await key('Escape');await checkFocus(select('rebound'));
    await key('Escape');await checkFocus('#pm-school');
    assert.ok(await page.isVisible('#pause'));
    await key('Escape');
    await page.waitForFunction(()=>!document.querySelector('#pause').open);
    const play=()=>page.evaluate(()=>{
      const step=seconds=>FF.advance(seconds,60,false),down=k=>FF.key(k),up=k=>FF.key(k,'keyup');
      down('Space');step(.75);up('Space');
      const rolling=FF.Style.label();
      down('ShiftLeft');step(.3);up('ShiftLeft');
      const afterShift=FF.Style.label();
      for(let i=0;i<600&&FF.G.state==='rolling'&&FF.cart.translation().z<FF.course.lip-.6;i++)step(1/60);
      down('Space');up('Space');
      for(let i=0;i<360&&FF.G.state!=='report';i++)step(.15);
      return {rolling,afterShift,state:FF.G.state,moves:FF.run.style?.moves,count:FF.Style.progress().eject};
    });
    const first=await play();
    assert.equal(first.state,'report');
    assert.match(first.rolling,/Orange .*Space/);
    assert.equal(first.afterShift,first.rolling,'the optional pose key must not change a rolling cue');
    assert.ok(first.moves.includes('eject'));assert.equal(first.count,1);
    assert.match(await page.innerText('.school-result'),/Lesson complete/);
    await click('#report .ff-school-open');
    await click(select('eject'));
    assert.equal(await page.locator('[data-practice]').count(),0);
    await key('Escape');await checkFocus(select('eject'));
    await key('Escape');await checkFocus('#report .ff-school-open');
    await click('#againbtn');
    assert.deepEqual(await page.evaluate(()=>[FF.G.state,FF.StuntSchool.current,FF.Style.progress().eject]),['aim','eject',1]);
    await key('Escape');await click('#exit-run');
    assert.equal(await page.evaluate(()=>FF.StuntSchool.current),null);
    // The old circuit menu is no longer a public route. Exercise its
    // retained nested-dialog lifecycle separately from the title flow.
    assert.ok(await page.isHidden('#circuitbtn'));
    await page.evaluate(()=>document.getElementById('circuitbtn').click());
    await click('#book-btn');
    await click('#circuit [data-stunt="side"]');await checkFocus('[data-school-back]');
    await key('Escape');await checkFocus('#circuit [data-stunt="side"]');
    await click('#circuit [data-stunt="dive"]');await click('[data-practice]');
    assert.deepEqual(await page.evaluate(()=>[FF.G.state,FF.StuntSchool.current,FF.Circuit.open,FF.Circuit.active]),['aim','dive',false,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS Stunt School navigation, mobile width, guided run, progress, retry, pause/report isolation and Circuit book');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
