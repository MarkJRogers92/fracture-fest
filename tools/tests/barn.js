// Exercise real impact cascades. A replay may change the checkout signs but
// must never rescore the live props, even when played backwards.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport:{width:1024,height:576} });
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic'}));
      localStorage.setItem('ff-course-records-v1',JSON.stringify({plaza:{best:1,cleared:['a','b','c','d']}}));
    });
    const url=pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.resolve(__dirname,'../../index.html')));
    url.search='?nointro&balanceSeed=barn';
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.FF,null,{timeout:120000});
    const data=await page.evaluate(()=>{
      FF.manualFrames=true;
      const wait=(seconds,fps=60)=>FF.advance(seconds,fps,false);
      const click=id=>document.getElementById(id).click();
      const select=id=>{ document.querySelector('[data-course="'+id+'"]').click(); wait(.1); };
      select('barn');
      const displays=FF.courseGroup.children.filter(p=>/^Shelf \d+$/.test(p.name));
      const goods=FF.courseGroup.children.filter(p=>/^Bulk pack \d+$/.test(p.name));
      const poses=()=>[...displays,...goods].flatMap(p=>p.position.toArray());
      const stats=()=>[FF.run.barnShelves,FF.run.barnGoods,FF.run.barnVend,FF.run.barnBonus,FF.Barn.mask];
      const out={course:FF.course.id,shelves:displays.length,packs:goods.length,runs:[]};
      function shop(charge,bail) {
        click(FF.G.state==='title'?'startbtn':'againbtn');wait(.5);
        const idle=stats(), ready=poses();
        FF.key('Space'); wait(1/60); FF.G.charge=charge; FF.key('Space','keyup');
        let pressed=false;
        for(let i=0;i<2200 && FF.G.state!=='report';i++) {
          const fps=FF.G.state==='rolling'?120:40;
          wait(1/fps,fps);
          if (bail && !pressed && FF.G.state==='rolling' && FF.cart.translation().z > -4.2) {
            FF.key('Space');FF.key('Space','keyup');pressed=true;
          }
        }
        const result={charge,bail,idle,state:FF.G.state,stats:stats(),score:FF.run.score,huck:FF.run.huck};
        out.runs.push(result);
        return ready;
      }
      shop(.7,false);
      let positions;
      for(const charge of [.9,.91,.88,.94,.92,.86,.93,.95,.84]) {
        positions=shop(charge,true);
        if (out.runs.some(r=>r.huck && r.stats[0]>=2) && out.runs.some(r=>r.stats[2]) && FF.Barn.mask) break;
      }
      out.before=[...stats(),FF.run.score];
      click('replaybtn');
      FF.Replay.seek(FF.Replay.span[1]);out.end=FF.Barn.shown;
      FF.Replay.seek(0);out.start=FF.Barn.shown;out.rewindError=Math.max(...poses().map((v,i)=>Math.abs(v-positions[i])));
      FF.Replay.close();out.restored=FF.Barn.shown;out.after=[...stats(),FF.run.score];
      click('coursesbtn');wait(.1);select('plaza');select('barn');
      out.returned=[FF.Barn.mask,FF.Barn.shown];
      return out;
    });
    console.log(JSON.stringify(data));
    assert.deepEqual(errors,[]);
    assert.equal(data.course,'barn');
    assert.equal(data.shelves,3);
    assert.equal(data.packs,18);
    for (const {idle,state,stats,score} of data.runs) {
      assert.deepEqual(idle,[0,0,false,0,0]);
      assert.equal(state,'report');
      const [shelves,boxes,soda,bonus,mask]=stats;
      const bits=n=>n.toString(2).split('1').length-1;
      assert.equal(shelves,bits(mask&7));
      assert.equal(boxes,bits((mask>>3)&0x3ffff));
      assert.equal(soda,!!(mask&(1<<21)));
      assert.equal(bonus,1200*shelves+150*boxes+(soda?1800:0));
      assert.ok(Number.isFinite(score) && score>=bonus);
    }
    assert.ok(data.runs.some(r=>r.stats[0]>=1 && r.stats[1]>=6));
    assert.ok(data.runs.some(r=>r.huck && r.stats[0]>=2));
    assert.ok(data.runs.some(r=>r.stats[2]));
    assert.equal(data.end,data.before[4]);
    assert.equal(data.start,0);
    assert.ok(data.rewindError<.02);
    assert.equal(data.restored,data.end);
    assert.deepEqual(data.before,data.after);
    assert.deepEqual(data.returned,[0,0]);
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
