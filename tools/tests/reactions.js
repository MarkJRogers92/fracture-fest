// Use decoded recordings on the dry voice bus. Run the game input path, then
// hold the physics clock to check that long falls can add a second sound.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,
   args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem('ff-tutorial-v1','done');
    localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',banter:'reports',motion:true,rider:'classic'}));
  });
  await p.goto(await require('./game-origin.cjs')()+'?nointro&balanceSeed=effort',{timeout:160000});
  await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
  await p.evaluate(()=>{FF.manualFrames=true;document.getElementById('startbtn').click()});
  await p.waitForFunction(()=>FF.SFX.loaded()===53&&FF.AU.ctx.state==='running',null,{timeout:60000});
  const result=await p.evaluate(async()=>{
    const {AU,SFX}=FF,step=s=>FF.advance(s,60,false);
    const meter=AU.ctx.createAnalyser();meter.fftSize=2048;AU.dry.connect(meter);
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const samples=new Float32Array(meter.fftSize);
    async function peak(){
      let max=0;
      for(let i=0;i<10;i++){await wait(23);meter.getFloatTimeDomainData(samples);
        for(const x of samples)max=Math.max(max,Math.abs(x))}
      return max;
    }
    step(.2);FF.key('Space');step(.81);FF.key('Space','keyup');const push=await peak();
    for(let i=0;i<500&&FF.G.state==='rolling';i++){
      if(FF.cart.translation().z>FF.course.lip-.6){FF.key('Space');FF.key('Space','keyup')}
      step(1/60);
    }
    const flight=await peak(),state=FF.G.state;
    await wait(1400);SFX.descend(1.2,-8);
    const descent=await peak();
    SFX.land(10);await wait(100);SFX.rebound();const rebound=await peak();
    const events=SFX.reactions.map(r=>r.slice());SFX.reset();
    const opt=document.getElementById('reactions');opt.value='off';opt.dispatchEvent(new Event('input'));
    SFX.takeoff(.8);SFX.fall();SFX.descend(.9,-8);SFX.rebound();
    return {push,flight,descent,rebound,events,state,added:SFX.reactions.length-events.length,
      setting:JSON.parse(localStorage.getItem('ff-settings-v1')).reactions};
  });
  console.log(JSON.stringify(result));assert.deepEqual(errors,[]);
  assert.equal(result.state,'ragdoll');
  assert.deepEqual(result.events.map(e=>e[0]),['launch','bail','drop','rebound']);
  for(const n of ['push','flight','descent','rebound'])assert.ok(result[n]>.01&&result[n]<1,n);
  assert.equal(result.setting,'off');assert.equal(result.added,0);
  console.log('PASS decoded launch, bail, drop, rebound, saved mute');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
