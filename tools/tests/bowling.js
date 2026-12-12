// Gutterball Lanes. Exercise normal controls and the rack's real collisions.
// A replay is observational: scrubbing must not award another strike.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport:{width:1280,height:720} });
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-course-records-v1',JSON.stringify({plaza:{best:1,cleared:['a','b','c','d']}}));
    });
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.resolve(__dirname,'../../index.html')));
    url.search='?nointro&balanceSeed=bowl';
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.FF,null,{timeout:120000});
    const data = await page.evaluate(()=>{
      FF.manualFrames=true;
      const step = (sec,fps=60)=>FF.advance(sec,fps,false);
      const click = id=>document.getElementById(id).click();
      const select = id=>document.querySelector('[data-course="'+id+'"]').click();
      select('bowling'); step(.1);
      const pins = FF.courseGroup.children.filter(p=>/^Pin \d+$/.test(p.name));
      function standing() { return pins.filter(p=>p.visible && p.quaternion.x**2+p.quaternion.z**2<.2132).length; }
      const out = { course:FF.course.id, rack:standing() };
      function bowl(charge,bail) {
        click(FF.G.state==='title'?'startbtn':'againbtn'); step(.4);
        const idle = [standing(),FF.run.pinCount,FF.run.pinBonus,FF.run.strike];
        FF.key('Space');step(1/60);FF.G.charge=charge;FF.key('Space','keyup');
        let pressed=false;
        for(let i=0;i<2200 && FF.G.state!=='report';i++) {
          const fps=FF.G.state==='rolling'?120:40;
          step(1/fps,fps);
          if(bail && !pressed && FF.G.state==='rolling' && FF.cart.translation().z > -4.2) {
            FF.key('Space');FF.key('Space','keyup');pressed=true;
          }
        }
        const { pinCount, pinBonus, strike, score, huck } = FF.run;
        return { state:FF.G.state,idle,pinCount,pinBonus,strike,score,huck,standing:standing() };
      }
      out.bail = bowl(.8,true);
      // Keep a little headroom for platform differences in tumbling contacts.
      out.rolls = [];
      for(const charge of [.9,.85,.95,1,.88,.75,.94,.86]) {
        out.strike = bowl(charge,true);
        out.rolls.push([charge,out.strike.pinCount]);
        if(out.strike.strike) break;
      }
      const stats = ()=>[FF.run.pinCount,FF.run.pinBonus,FF.run.score];
      out.before = stats();
      click('replaybtn');
      FF.Replay.seek(FF.Replay.span[1]); out.end = FF.Bowling.shown;
      FF.Replay.seek(0); out.start = [standing(),FF.Bowling.shown];
      FF.Replay.close(); out.restored=FF.Bowling.shown;
      out.after = stats();
      click('coursesbtn'); step(.1);
      select('plaza'); step(.1); select('bowling'); step(.1);
      out.returned = [standing(),FF.Bowling.mask,FF.Bowling.shown];
      return out;
    });
    console.log(JSON.stringify(data));
    assert.deepEqual(errors,[]);
    assert.equal(data.course,'bowling');
    assert.equal(data.rack,10);
    for (const r of [data.bail,data.strike]) {
      assert.deepEqual(r.idle,[10,0,0,false]);
      assert.equal(r.state,'report');
      assert.ok(r.pinCount >= 3 && r.pinCount <= 10);
      assert.equal(r.pinBonus,400*r.pinCount+(r.pinCount===10 ? 3000 : 0));
      assert.ok(Number.isFinite(r.score) && r.score>=r.pinBonus);
    }
    assert.equal(data.bail.huck,true);
    assert.equal(data.strike.strike,true);
    assert.equal(data.strike.pinCount,10);
    assert.equal(data.end,1023);
    assert.deepEqual(data.start,[10,0]);
    assert.equal(data.restored,data.end);
    assert.deepEqual(data.before,data.after);
    assert.deepEqual(data.returned,[10,0,0]);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
