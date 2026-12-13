// Review fixtures for cold venue returns and crowded impact overlays.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({viewport:{width:800,height:600}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance'}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro',{timeout:120000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:120000});
    const order = await page.evaluate(() => {
      FF.manualFrames=true;
      const order=['mall','airport','garage','mall','bowling','putt','barn','carwash','plaza','airport','plaza'];
      const expected=['plaza'];
      for (const id of order) {
        document.querySelector('[data-course="'+id+'"]').click();
        FF.advance(1/60,60,false);
        if (expected.includes(id)) expected.splice(expected.indexOf(id),1);
        expected.push(id);
        if(expected.length>3)expected.shift();
        if(FF.course.id!==id || String(FF.cachedCourses)!==String(expected)) throw Error(id+': '+FF.cachedCourses);
      }
      document.getElementById('startbtn').click();
      FF.advance(.3,60,false);
      return FF.cachedCourses;
    });
    assert.deepEqual(order,['carwash','airport','plaza']);
    for(const [width,height] of [[800,600],[817,762],[1280,800],[390,844],[320,640]]) {
      await page.setViewportSize({width,height});
      const bad=await page.evaluate(async()=>{
        const el=id=>document.getElementById(id);
        await document.fonts.ready;
        const rect=id=>el(id).getBoundingClientRect();
        const problems=[];
        if(rect('hint').bottom>innerHeight+1)problems.push('aim instructions clipped');
        el('dress-controls').hidden=true;
        el('called-chip').hidden=false;
        el('called-chip').textContent='ER REQUESTS · LONG SHOT';
        el('combo').classList.add('on');
        el('feed').innerHTML='<div class="card"><b>Left humerus</b><em>Compound fracture</em><div class="pts">+13,576<small>×6.0</small></div></div>'.repeat(3);
        el('voice-caption').hidden=false;
        el('voice-caption').textContent='I came down here to contest a parking ticket and now I need a new spine.';
        el('pop').innerHTML='COMPOUND FRACTURE<small>Left humerus</small>';
        el('pop').classList.add('show');
        for(const a of el('hud').getAnimations({subtree:true})) { a.pause(); a.currentTime=500; }
        const ids=['called-chip','combo','feed','pop','bodymap','voice-caption'].filter(id=>el(id).getClientRects().length && getComputedStyle(el(id)).visibility==='visible');
        for(let i=0;i<ids.length;i++){
          const a=rect(ids[i]);
          if(a.left<-.5||a.right>innerWidth+.5)problems.push(ids[i]+' outside viewport');
          for(const other of ids.slice(i+1)){
            const b=rect(other);
            if(a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top)problems.push(ids[i]+' intersects '+other);
          }
        }
        return problems;
      });
      assert.deepEqual(bad,[],width+'x'+height+' '+bad);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
