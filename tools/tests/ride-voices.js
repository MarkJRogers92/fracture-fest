// Verify real decoding, rider selection and shared history in either distribution.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const cast = require('../../src/tripo-riders.json');

(async () => {
  const { riderLaunches, riderLines } = await import('../../src/modules/rider-lines.mjs');
  const browser = await chromium.launch({ executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({viewport:{width:375,height:760}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',volume:45,quality:'performance',captions:true}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    const url = process.env.FF_TEST_URL || pathToFileURL(path.resolve(__dirname,'../../index.html')).href;
    await page.goto(url+'?nointro&balanceSeed=cast',{ timeout:150000 });
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:120000});
    await page.click('#ride-change');
    const hear = page.locator('#hear-rider');
    assert.equal(await hear.isVisible(),false);
    for (const [id,{name}] of Object.entries(cast)) {
      await page.selectOption('#ride-skin',id);
      await page.waitForFunction(id=>FF.MeshyRider.skin===id,id);
      const before = await page.evaluate(()=>localStorage.getItem('ff-quips-v1'));
      await hear.click();
      await page.waitForFunction(()=>FF.AU.ctx?.state==='running');
      await page.waitForFunction(()=>{
        const meter=FF.AU.ctx.createAnalyser();
        FF.AU.dry.connect(meter);
        const samples=new Float32Array(meter.fftSize);
        return new Promise(resolve=>{
          const until=performance.now()+6500;
          function check(){
            meter.getFloatTimeDomainData(samples);
            const audible=samples.some(v=>Math.abs(v)>.012);
            if(audible || performance.now()>until){ FF.AU.dry.disconnect(meter);resolve(audible); }
            else requestAnimationFrame(check);
          }
          check();
        });
      },null,{timeout:9000});
      assert.equal(await page.textContent('#voice-sample'),riderLines[id].any[0]);
      assert.equal(await page.evaluate(()=>localStorage.getItem('ff-quips-v1')),before);
      if (process.env.FF_CAST_SHOTS && id==='zero') await page.screenshot({path:path.join(process.env.FF_CAST_SHOTS,'picker.png')});
      await hear.click();
      assert.equal(await page.textContent('#voice-sample'),'');
      await page.waitForFunction(()=>!!FF.Banter.launch()?.buffer);
      const calls = await page.evaluate(()=>{
        const reads=[];
        for(let i=0;i<7;i++){
          FF.SFX.reset(); FF.SFX.takeoff(.85);
          reads.push([FF.SFX.reactions.at(-1)?.[1],document.getElementById('voice-caption').textContent]);
        }
        FF.SFX.reset();
        return reads;
      });
      assert.deepEqual(calls.sort(),riderLaunches[id].map(c=>[c.key,c.text]).sort());
      console.log(name,'preview and 7 launches passed');
    }
    await hear.click();
    await page.click('#ride-drawer .drawer-back');
    assert.equal(await hear.getAttribute('aria-pressed'),'false');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
