// Exercise the same charge, bail, flight and rebound inputs a player uses.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const url = process.env.FF_TEST_URL || pathToFileURL(resolve(__dirname,'../../index.html')).href;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1', JSON.stringify({rider:'classic',quality:'performance',volume:0}));
      localStorage.setItem('ff-stunts-v1','["tuck"]');
    });
    await page.goto(url+'?nointro&balanceSeed=crashdown',{timeout:180000});
    await page.waitForFunction(()=>window.FF && FF.G.state==='title',null,{timeout:180000});
    await page.evaluate(() => {
      FF.manualFrames=true;
      window.el=id=>document.getElementById(id);
      window.step=(n=1)=>FF.advance(n/60,60,false);
      window.until=(test,limit=1200)=>{
        for(let i=0;i<limit;i++){if(test())return;step()}
        throw Error('Missed '+test+' in '+FF.G.state+', '+FF.course.id);
      };
      window.tap=key=>{FF.key(key);FF.key(key,'keyup')};
      window.fly=(power=.8)=>{
        if(FF.G.state==='title')el('startbtn').click();
        FF.key('Space');until(()=>FF.G.charge>=power);FF.key('Space','keyup');
        until(()=>!el('huckCue').hidden&&!el('huckCue').classList.contains('bail-soon'));
        tap('Space');until(()=>FF.G.state==='ragdoll');step(22);
      };
      window.mesh=name=>FF.scene.getObjectByName(name);
    });
    const air = await page.evaluate(()=>{
      fly();
      return [FF.run.huck, !!FF.run.crashdown, el('air-panel').innerText, mesh('Crashdown target')?.visible];
    });
    assert.equal(air[0],true);
    assert.equal(air[1],false,'a bail is not a drop');
    assert.match(air[2],/crashdown/i);
    assert.equal(air[3],true);
    const guarded = await page.evaluate(()=>{
      const values=[];
      FF.key('Space');step(17);FF.key('Space','keyup');values.push(!!FF.run.crashdown);
      FF.key('ArrowUp');tap('Space');FF.key('ArrowUp','keyup');values.push(!!FF.run.crashdown);
      FF.key('Space');tap('ArrowRight');FF.key('Space','keyup');values.push(!!FF.run.crashdown);
      FF.key('Space');tap('Escape');FF.key('Space','keyup');
      if(!el('pause').open)throw Error('Pause failed');
      el('resume').click();step();
      values.push(!!FF.run.crashdown);
      return values;
    });
    assert.deepEqual(guarded,[false,false,false,false]);
    const result = await page.evaluate(()=>{
      tap('KeyR');fly();
      until(()=>FF.RB.chest.translation().z>10);
      const before=FF.RB.chest.linvel();
      FF.key('Space');step(3);FF.key('Space','keyup');step();
      const after=FF.RB.chest.linvel(), drop=FF.run.crashdown;
      tap('Space');step();
      if(drop!==FF.run.crashdown)throw Error('a second tap replaced the drop');
      until(()=>FF.run.style.window>FF.G.simT);
      const wave=mesh('Crashdown wave').visible;
      tap('Space');step(3);
      const signature=FF.run.style.signature;
      until(()=>FF.G.state==='report',3000);
      return {before,after,drop,wave,signature,moves:FF.run.style.moves,progress:FF.Style.progress(),ledger:el('case-score').textContent};
    });
    console.log('Plaza',result.drop,result.signature);
    assert.ok(result.before.z>5 && result.after.z<result.before.z/2 && result.after.y < -10);
    assert.ok(result.drop.target && result.drop.target.normal.y>.8 && Math.hypot(result.drop.target.point.x-result.drop.point.x,result.drop.target.point.z-result.drop.point.z)<1, 'the ring predicts the impact within one metre');
    assert.ok(result.drop.hit>result.drop.start && result.drop.count>0,'a real impact scattered props');
    assert.ok(result.wave,'the wave appears on the first impact frame');
    assert.equal(result.signature,'aftershock');
    assert.equal(result.moves.filter(id=>id==='crashdown').length,1);
    assert.deepEqual([result.progress.tuck,result.progress.crashdown,result.progress.aftershock],[1,1,1]);
    assert.match(result.ledger,/Crashdown/);
    const clip = await page.evaluate(()=>{
      const button = el('dropbtn');
      if(!button)throw Error('Missing drop replay');
      button.click();
      const [low,high]=FF.Replay.span;
      const pre=FF.Replay.sim<FF.run.crashdown.start;
      const title=el('replay-mode').textContent;
      const controls=Array.from(el('replay-moments').children,b=>b.dataset.moment);
      const jump=name=>el('replay-moments').querySelector('[data-moment="'+name+'"]').click();
      jump('dive');
      const diving=mesh('Crashdown streaks').visible;
      jump('crashdown');
      const position=FF.camera.position.clone(), rotation=FF.camera.quaternion.clone();
      const struck=mesh('Crashdown wave').visible;
      jump('bounce');const bounced=el('replay-impact').textContent;
      jump('crashdown');
      const same=position.equals(FF.camera.position) && rotation.equals(FF.camera.quaternion);
      FF.Replay.seek(high);
      const post=FF.Replay.sim>FF.run.crashdown.hit;
      if (!el('replay-full').offsetWidth) el('replay-tools').click();
      if (!el('replay-full').offsetWidth) throw Error('No way back to the full recording');
      el('replay-full').click();
      const full=FF.Replay.span[1];
      el('replay-back').click();
      return {pre,post,low,high,full,title,controls,diving,struck,bounced,same};
    });
    assert.match(clip.title,/Aftershock/);
    assert.deepEqual(clip.controls,['dive','crashdown','bounce']);
    assert.ok(clip.diving && clip.struck && clip.same,'Impact Cam replays the same shot and effects on every seek');
    assert.match(clip.bounced,/Aftershock/);
    assert.ok(clip.pre && clip.post && 0<clip.low && clip.low<clip.high && clip.high<clip.full,'clip brackets the dive and lands inside the full run');
    const replay = await page.evaluate(()=>{
      const show=()=>mesh('Crashdown wave').visible;
      const score=FF.run.score;
      el('replaybtn').click();
      const jump=document.querySelector('[data-moment="crashdown"]');
      jump.click();
      const seen=show(), atImpact=FF.Replay.sim>=FF.run.crashdown.hit, scale=mesh('Crashdown wave').scale.x;
      FF.Replay.seek(0);const early=show();
      FF.Replay.seek(FF.Replay.span[1]);const late=show();
      jump.click();const same=show()&&scale===mesh('Crashdown wave').scale.x;
      el('replay-back').click();
      const restored=!show()&&score===FF.run.score;
      el('againbtn').click();step();
      return [seen,atImpact,early,late,same,restored,!!FF.run.crashdown,show()];
    });
    assert.deepEqual(replay,[true,true,false,false,true,true,false,false]);
    const reduced=await page.evaluate(()=>{
      el('motion').click();el('landing-guide').click();
      fly();const prompt=!el('drop-guide').hidden;
      const shown=()=>['target','arrow','radius','wave','streaks'].some(name=>mesh('Crashdown '+name).visible);
      const preview=shown();tap('Space');step(3);const diving=shown();
      until(()=>FF.run.crashdown?.hit);
      const wave=shown(), scored=FF.run.style.moves.includes('crashdown');
      el('motion').click();el('landing-guide').click();
      return {prompt,preview,diving,wave,scored};
    });
    assert.deepEqual(reduced,{prompt:true,preview:false,diving:false,wave:false,scored:true});
    const formats=await page.evaluate(()=>{
      const exit=()=>{el('exit-run').click();step(3)};
      exit();
      el('tab-overdrive').click();el('od-seed').value='gofast';el('od-start').click();
      step(6);fly();tap('Space');until(()=>FF.run.crashdown?.hit);
      const overdrive=[!!FF.Circuit.overdrive,FF.course.id,FF.run.style.moves.includes('crashdown')];
      exit();
      document.querySelector('[data-mode=career]').click();
      fly();tap('Space');until(()=>FF.G.state==='report',3000);
      const career=[!!FF.run.crashdown?.hit,!!FF.run.style,FF.Career.stars()>0];
      el('coursesbtn').click();step(3);
      document.querySelector('[data-mode=arcade]').click();
      el('dailybtn').click();FF.Arrival.skip();step(6);fly();
      const daily=[!!FF.Daily.active,el('drop-guide').hidden,!mesh('Crashdown target').visible];
      tap('Space');step();daily.push(!FF.run.crashdown);
      return {overdrive,career,daily};
    });
    assert.deepEqual(formats,{overdrive:[true,'plaza',true],career:[true,false,true],daily:[true,true,true,true]});
    assert.deepEqual(errors,[]);
    console.log('PASS guarded inputs, slam, wave, bounce, mastery, clip, seek, retry, reduced effects, Overdrive, Career and Daily');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
