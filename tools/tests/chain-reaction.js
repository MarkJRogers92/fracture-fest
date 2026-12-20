const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const playChains=require('./chain-play.cjs');

(async()=>{
  const url=process.env.FF_CHAIN_URL||await require('./game-origin.cjs')();
  const browser=process.env.FF_BROWSER==='webkit'?await webkit.launch():await chromium.launch({
    executablePath:process.env.FF_CHROMIUM_PATH||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage({viewport:{width:1152,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const quality=process.env.FF_CHAIN_QUALITY||'balanced';
    await page.addInitScript(q=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({volume:0,quality:q,rider:'classic'}));
      localStorage.setItem('ff-mutators-v1','["moon"]');
    },quality);
    await page.goto(url+'?nointro&balanceSeed=demolition',{timeout:180000});
    await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:180000});
    const report=await page.evaluate(playChains);
    console.log(browser.version(),JSON.stringify(report));
    assert.equal(report.gl,0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
