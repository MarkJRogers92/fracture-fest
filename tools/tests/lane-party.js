// Real six-turn match, including restart, hand-off, instant replay and rematch.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await p.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=party',{timeout:180000});
    await p.waitForFunction(()=>window.FF,null,{timeout:180000});
    const click=s=>p.evaluate(sel=>document.querySelector(sel).click(),s);
    const saves=()=>p.evaluate(()=>['ff-course-records-v1','ff-stunts-v1','ff-ghost-v1','ff-rank-v1','ff-stunt-mastery-v1'].map(k=>localStorage.getItem(k)));
    const before=await saves();
    await p.evaluate(()=>{FF.manualFrames=true});
    assert.ok(await p.isHidden('#lane-party'));
    await click('[data-course=bowling]');
    assert.ok(await p.isVisible('#lane-party'));
    await click('[data-bowlers="2"]');
    const rows=[0,0];
    for(let i=0;i<6;i++){
      const who=i%2,frame=1+Math.floor(i/2);
      const result=await p.evaluate(i=>{
        const step=t=>FF.advance(t,60,false),g=FF.G;
        if(i===1){FF.key('KeyR');FF.key('KeyR','keyup')}
        step(.3);
        const label=document.getElementById('scorelbl').textContent;
        if(FF.CalledShot.want||FF.Ghost.best)throw Error('Solo mode leaked');
        FF.key('Space');step(.1);g.charge=i%2===0?.9:.14;FF.key('Space','keyup');
        for(let j=0;j<120 && g.state!=='report';j++)step(.4);
        if(g.state!=='report')throw Error('Report never opened');
        const board=document.querySelector('.party-board .paper');
        return {label, pins:FF.run.pinCount, scores:[...board.querySelectorAll('tbody tr')].map(r=>Number(r.cells[4].textContent)),
          heading:board.querySelector('h2').textContent, next:document.getElementById('againbtn').textContent,
          width:[board.scrollWidth,board.clientWidth]};
      },i);
      console.log(i+1,JSON.stringify(result));
      assert.equal(result.label,`P${who+1} · FRAME ${frame}/3`);
      rows[who]+=result.pins+(result.pins===10?3:0);
      assert.deepEqual(result.scores,rows);
      assert.ok(result.width[0]<=result.width[1]+1);
      assert.equal(result.next,i===5?'Rematch':'Pass to Player '+(who===0?2:1));
      if(i===0){
        await click('#replaybtn');
        await p.evaluate(()=>{FF.Replay.seek(0);FF.Replay.seek(FF.Replay.span[1]);FF.Replay.close()});
        assert.equal(await p.textContent('#againbtn'),'Pass to Player 2');
      }
      if(i===5){
        assert.match(result.heading,rows[0]===rows[1]?/Tie/:rows[0]>rows[1]?/Player 1 wins/:/Player 2 wins/);
        if(process.env.FF_SHOTS) {
          await p.evaluate(()=>FF.advance(.05,60,true));
          await p.screenshot({path:path.join(process.env.FF_SHOTS,'lane-party.jpg'),animations:'disabled',timeout:120000});
        }
      }
      if (i===2) await p.evaluate(()=>{FF.key('KeyR');FF.key('KeyR','keyup')});
      else await click('#againbtn');
    }
    assert.equal(await p.textContent('#scorelbl'),'P1 · FRAME 1/3');
    assert.deepEqual(await saves(),before);
    for (const n of [3,4,0]){
      await p.evaluate(()=>FF.key('Escape'));
      await click('#exit-run');
      await click(n?'[data-bowlers="'+n+'"]':'#startbtn');
      assert.equal(await p.textContent('#scorelbl'),n?'P1 · FRAME 1/3':'POINTS');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS Lane Party, all three match sizes, six full turns, replay, rematch, records and solo exit.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
