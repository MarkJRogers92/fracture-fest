// Verify the switch from bail to flail to pose using actual flight and input state.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname,'../../index.html')).href;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for (const [width,height] of [[1280,720],[568,320],[390,844]]) {
      const touch = width < 1000;
      const page = await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
      const errors = [];
      page.on('pageerror', e=>errors.push(e.message));
      await page.addInitScript(()=>{
        localStorage.setItem('ff-tutorial-v1','done');
        localStorage.setItem('ff-stats-v1',JSON.stringify({v:1,runs:{arcade:4,safety:0}}));
        localStorage.setItem('ff-settings-v1',JSON.stringify({arcadeControls:'advanced',quality:'performance',volume:0,rider:'classic'}));
      });
      await page.goto(url+'?nointro&balanceSeed=flight-controls',{timeout:180000});
      await page.waitForFunction(()=>window.FF && !FF.G.splash && FF.G.state==='title',null,{timeout:120000});
      const result = await page.evaluate(()=>{
        FF.manualFrames = true;
        const el = id=>document.getElementById(id);
        const step = (n=1)=>FF.advance(n/60,60,false);
        el('startbtn').click(); step(20);
        FF.key('Space'); step(); FF.G.charge=.85; FF.key('Space','keyup');
        for(let i=0;i<500 && (el('huckCue').hidden || el('huckCue').classList.contains('bail-soon'));i++) step();
        FF.key('Space');
        for(let i=0;i<180 && FF.G.state==='rolling';i++) step();
        const read = ()=>{
          step(4);
          const keys=el('air-keys'), card=el('air-panel'), r=card.getBoundingClientRect();
          return {keys:keys.innerText, mode:el('air-mode').innerText, hint:el('hint').innerText,
            pose:FF.run.style.pose, flail:FF.Aerial.read().flail, shown:!card.hidden,
            fits:keys.scrollWidth<=keys.clientWidth+1 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight};
        };
        const flail=read();
        FF.key('ArrowUp'); const flip=read();
        FF.key('ShiftLeft'); const both=read();
        FF.key('Space','keyup'); const dive=read();
        FF.key('ArrowUp','keyup'); const star=read();
        FF.key('ShiftLeft','keyup'); const idle=read();
        FF.G.padSeen=true; const pad=read();
        FF.Aerial.spend(10); const empty=read();
        // The upgraded Runway Model perk can still pose with an empty meter.
        FF.run.odKit={model:2};
        const free=read();
        FF.key('ShiftLeft'); const freeStar=read();
        return {flail,flip,both,dive,star,idle,pad,empty,free,freeStar};
      });
      const {flail,flip,both,dive,star,idle,pad,empty}=result;
      assert.deepEqual(errors,[]);
      for(const [key,v] of Object.entries(result)) assert.ok(v.shown && v.fits, width+' '+key+' must fit');
      assert.ok(flail.flail && !flail.pose);
      assert.match(flail.mode,/flail/i);
      assert.match(flail.hint,touch?/release flail, then hold pose/i:/release space, then hold shift to pose/i);
      assert.match(flip.mode,/front flip/i);
      assert.match(flip.keys,/roll/i);
      assert.ok(both.flail && !both.pose);
      assert.match(both.hint,touch?/release flail to pose/i:/release space to pose/i);
      assert.equal(dive.pose,'reach');
      assert.match(dive.mode,/high dive/i);
      assert.match(dive.keys,/tuck/i);
      assert.doesNotMatch(dive.keys,/flip/i);
      assert.equal(star.pose,'star');
      assert.match(star.mode,/starfish/i);
      assert.match(star.hint,/release .*before impact/i);
      assert.match(idle.keys,/flail/i); assert.match(idle.keys,/pose/i);
      assert.match(pad.keys,/\bA\b/); assert.match(pad.keys,/LT/);
      assert.match(empty.mode,/spent/i); assert.doesNotMatch(empty.hint,/hold|pose|flip/i);
      assert.match(result.free.mode,/free poses/i);
      assert.doesNotMatch(result.free.keys,/flip/i);
      assert.equal(result.freeStar.pose,'star');
      assert.match(result.freeStar.mode,/starfish/i);
      console.log('PASS',width,height,'flail, flip, conflicting inputs, pose, release, pad and depleted meter');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
