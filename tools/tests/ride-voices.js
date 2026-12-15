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
    await page.evaluate(()=>{ FF.manualFrames=true; });
    await page.click('#ride-change');
    const hear = page.locator('#hear-rider');
    assert.equal(await hear.isVisible(),false);
    for (const [id,{name}] of Object.entries(cast)) {
      await page.selectOption('#ride-skin',id);
      await page.waitForFunction(id=>FF.MeshyRider.skin===id,id);
      const before = await page.evaluate(()=>localStorage.getItem('ff-quips-v1'));
      await hear.click();
      await page.waitForFunction(()=>FF.AU.ctx?.state==='running',null,{polling:20,timeout:9000});
      // Stop in the same turn that detects the sound. On software-rendered
      // browsers a second UI round trip can land after playback and restart it.
      const preview = await page.evaluate(async ()=>{
        const button=document.getElementById('hear-rider'), caption=document.getElementById('voice-sample');
        const meter=FF.AU.ctx.createAnalyser();
        FF.AU.dry.connect(meter);
        const samples=new Float32Array(meter.fftSize), until=performance.now()+6500;
        try {
          while (true) {
            meter.getFloatTimeDomainData(samples);
            if (samples.some(v=>Math.abs(v)>.012)) break;
            if (performance.now()>until) throw Error('No audible rider preview');
            await new Promise(resolve=>setTimeout(resolve,20));
          }
          const playing=button.getAttribute('aria-pressed'), text=caption.textContent;
          const history=localStorage.getItem('ff-quips-v1');
          button.click();
          return {playing,text,history,after:caption.textContent,pressed:button.getAttribute('aria-pressed')};
        } finally { FF.AU.dry.disconnect(meter); }
      });
      assert.deepEqual(preview,{playing:'true',text:riderLines[id].any[0],history:before,after:'',pressed:'false'});
      if (process.env.FF_CAST_SHOTS && id==='zero') {
        await hear.click();
        await page.screenshot({path:path.join(process.env.FF_CAST_SHOTS,'picker.png')});
        await page.waitForFunction(()=>document.getElementById('hear-rider').getAttribute('aria-pressed')==='false');
      }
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
