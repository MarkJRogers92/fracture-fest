// Full ten-stop Crash Crown on phone controls. Play real attempts, including a
// retry after a redraw. Verify committed scores, route stakes and isolation.
const legacyMode = require('./legacy-modes.cjs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-circuit-v1',JSON.stringify({stunt:{best:15100,stars:4}}));
    });
    await page.goto(pathToFileURL(process.env.FF_TEST_HTML||path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=crown',{timeout:180000});
    await page.waitForFunction(()=>window.FF&&FF.G.state==='title',null,{timeout:180000});
    await page.evaluate(async()=>{FF.manualFrames=true;await document.fonts.ready});
    const click=selector=>page.evaluate(selector=>{
      const el=document.querySelector(selector);
      if(!el?.getClientRects().length)throw Error('Missing control '+selector);
      el.click();FF.advance(.06,60,false);
    },selector);
    const fit=async()=>assert.ok(await page.locator('#circuit').evaluate(d=>d.open&&d.scrollWidth<=d.clientWidth+1&&
      [...d.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1)),'clipped modal or card');
    const saved=()=>page.evaluate(()=>['ff-course-records-v1','ff-safety-records-v1','ff-ghost-v1'].map(k=>localStorage.getItem(k)));
    const offers=()=>page.locator('[data-perk]').evaluateAll(els=>els.map(x=>x.dataset.perk));
    const play=()=>page.evaluate(()=>{
      const {G,key}=FF,down=k=>key(k),up=k=>key(k,'keyup');
      FF.advance(.3,60,false);down('Space');FF.advance(.1,60,false);
      G.charge=.83;up('Space');down('ShiftLeft');
      let bailed=false,air=0,rebound=false;
      for(let i=0;i<3300&&G.state!=='report';i++){
        if(!bailed&&G.state==='rolling'&&FF.cart.translation().z>FF.course.lip-.6){
          bailed=true;down('Space');up('Space');
        }
        if(G.state==='ragdoll'){
          air++;
          if(air===3)down('ArrowDown');
          if(air===18){up('ShiftLeft');down('Space')}
          if(!rebound&&FF.run.style.window>G.simT){up('Space');down('ShiftLeft');rebound=true}
        }
        FF.advance(1/60,60,false);
      }
      ['Space','ArrowDown','ShiftLeft'].forEach(up);
      if(G.state!=='report')throw Error('No report');
      return {...FF.Circuit.result,style:FF.run.style.moves};
    });
    await legacyMode(page,'circuit');await fit();await click('#champion-card');await fit();
    await click('#tour-back');assert.equal(await page.evaluate(()=>document.activeElement.id),'champion-card');
    await click('#champion-card');await click('#risk-start');
    const before=await saved(),venues=new Set(),perks=new Set();
    let sum=0,stars=0,turns=0,stake=0;
    for(let i=1;i<=10;i++){
      const current=await page.evaluate(()=>[FF.G.state,FF.Circuit.leg,FF.Circuit.length,FF.Circuit.bank,FF.Circuit.championship,FF.course.id]);
      const course=current.pop();
      assert.deepEqual(current,['aim',i,10,sum,true]);
      if(i<=7)assert.ok(!venues.has(course));
      venues.add(course);
      let result=await play();
      if(stake&&!result.hit&&!result.covered)assert.equal(result.bonus,-Math.round(result.score*stake/100));
      if(i<10){
        await click('#tour-next');await fit();
        const cards=await offers();assert.equal(new Set(cards).size,3);
        if(i===1||i===7){
          await click('#crown-roll');
          const fresh=await offers();
          assert.equal(new Set([...cards,...fresh]).size,6);
          assert.ok(!await page.isVisible('#crown-roll'));
          await click('[data-perk]');await click('#tour-back');
          assert.deepEqual(await offers(),fresh);
          if(i===1){
            await click('#tour-back');await click('#againbtn');result=await play();
            await click('#tour-next');assert.deepEqual(await offers(),fresh);
          }
        }
        if(i>=7)assert.ok(!await page.isVisible('#crown-roll'));
        const options=await offers(),choice=options.includes('house')?'house':options[0];
        assert.ok(!perks.has(choice));perks.add(choice);
        await click('[data-perk="'+choice+'"]');await fit();
        const routes=await page.locator('[data-destination]').count();
        assert.ok(await page.evaluate(()=>[...document.querySelectorAll('[data-destination] .venue use')].every(el=>{
          const ref=el.getAttribute('href');
          return ref?.startsWith('#tour-') && el.ownerSVGElement.contains(document.getElementById(ref.slice(1)));
        })), 'Each route card resolves its own pin artwork');
        assert.equal(routes,i===6||i===9?1:2);
        stake=routes===2&&i!==8?(perks.has('house')?50:25):0;
        await click(stake?'[data-destination]:last-child':'[data-destination]');
        assert.ok(await page.evaluate(id=>FF.Circuit.has(id),choice));
      }else assert.equal(course,'airport');
      assert.equal(result.sum,sum+result.score+result.bonus);
      turns+=result.style.length;
      sum=result.sum;
      stars+=Number(result.hit);
      console.log(i,course,result.score,result.bonus,sum);
    }
    assert.equal(venues.size,8);assert.equal(perks.size,9);assert.ok(turns>=10);
    assert.deepEqual(await saved(),before);
    const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('ff-circuit-v1')));
    assert.deepEqual(record,{stunt:{best:15100,stars:4},champion:{best:sum,stars}});
    await click('#tour-next');
    assert.deepEqual(await page.evaluate(()=>[FF.Circuit.leg,FF.Circuit.bank,FF.course.id]),[1,0,'plaza']);
    await play();await click('#coursesbtn');
    assert.equal(await page.evaluate(()=>FF.Circuit.active),false);
    assert.deepEqual(errors,[]);
    console.log('PASS Crash Crown route, hands, banking, retry, mixed scores, records and restart');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
