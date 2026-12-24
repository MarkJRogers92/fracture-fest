// Browser integration. Exercise real input handlers and a full Rapier takeoff.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

function prime() {
  if (!localStorage.getItem('ff-settings-v1')) localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',volume:0}));
  localStorage.setItem('ff-tutorial-v1','done');
  localStorage.setItem('ff-drill-v1', JSON.stringify({days:{},streak:0,lastMet:'',patient:true}));
}

function checkControls() {
  FF.manualFrames = true;
  const {G} = FF, el = id => document.getElementById(id);
  const results = [], cue = el('huckCue'), modes = el('arcade-controls');
  const ok = (yes, msg) => {
    if (!yes) throw Error(msg+' in '+G.state+' after '+results.join(', '));
    results.push(msg);
  };
  const step = (frames=1) => FF.advance(frames/60,60,false);
  const down = code => FF.key(code), up = code => FF.key(code,'keyup');
  function mode(name) {
    modes.value = name;
    modes.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function roll(rate) {
    step(3);
    down('Space'); step(30);
    ok(Math.abs(G.charge-rate/2)<.022, 'charge '+G.charge.toFixed(3)+' at '+rate);
    step(Math.round((.78-G.charge)*60/rate));
    up('Space');
    ok(G.state==='rolling' && !G.wantsFlail && !G.bailQueued, 'release to roll');
    for(let i=0;i<600 && G.state==='rolling' && (cue.hidden || cue.classList.contains('bail-soon'));i++) step();
    ok(G.state==='rolling' && !cue.hidden && !cue.classList.contains('bail-soon'),'orange cue');
  }
  function fly() {
    for(let i=0;i<160 && G.state==='rolling';i++) step();
    step(16);
    ok(FF.run.huck && FF.Aerial.airborne(), 'perfect bail');
  }
  function retry() { down('KeyR'); up('KeyR'); step(3); }
  ok(modes.value==='advanced' && !el('bail-focus').checked,'Advanced default');
  ok(!modes.getClientRects().length && /Tap Space on impact to bounce/.test(el('title-controls').textContent), 'unified title controls');
  el('startbtn').click();
  // A legacy Simple preference keeps its own Bail Focus setting, but uses current controls.
  mode('simple');
  ok(modes.value==='simple' && el('bail-focus').checked, 'saved Simple focus');
  roll(1);
  ok(G.bailFocusActive && el('huckPrompt').textContent==='PRESS SPACE', 'focused edge');
  down('Space'); fly();
  ok(G.wantsFlail && FF.Aerial.read().flail, 'held bail flails');
  down('ArrowUp'); step(7); up('Space'); step(2);
  ok(!G.wantsFlail && !FF.run.style.pose, 'release stops flailing');
  down('ShiftLeft'); step(32);
  ok(FF.run.style.pose==='reach' && FF.run.style.poses===1 && !FF.run.style.rebounds,'high dive');
  up('ShiftLeft'); up('ArrowUp'); retry();
  ok(!FF.run.style.pose && !G.wantsFlail && !G.actionHeld,'clean retry');
  el('bail-focus').click();
  roll(1);
  ok(!G.bailFocusActive, 'focus can be turned off on a legacy save');
  down('Space'); up('Space');
  ok(G.bailQueued && !G.actionHeld, 'early release queued');
  fly(); down('ShiftLeft'); down('ArrowDown'); step(32);
  ok(FF.run.style.pose==='tuck' && FF.run.style.poses===1,'tuck');
  up('ArrowDown'); up('ShiftLeft'); retry();
  el('bail-focus').click();
  mode('advanced');
  ok(!el('bail-focus').checked, 'separate focus preference');
  roll(1);
  ok(!G.bailFocusActive, 'no forced focus');
  down('Space'); fly(); up('Space'); step(3);
  ok(!FF.run.style.pose && !G.wantsFlail, 'manual release');
  down('ShiftLeft'); down('ArrowRight'); step(32);
  ok(FF.run.style.pose==='kick' && FF.run.style.poses===1,'manual kick');
  up('ShiftLeft'); up('ArrowRight'); retry();
  mode('simple');
  ok(el('bail-focus').checked, 'restore saved focus');
  roll(1);
  down('Space'); fly(); up('Space'); down('ShiftLeft'); step(34);
  ok(FF.run.style.pose==='star' && FF.run.style.poses===1, 'starfish');
  for (let i=0;i<600 && !FF.run.style.offered && G.state==='ragdoll';i++) step();
  ok(FF.run.style.offered && !FF.run.style.rebounds, 'a held pose never spends a bounce');
  up('ShiftLeft'); step(12);
  ok(!FF.run.style.pose && !FF.run.style.rebounds, 'pose ends without a bounce');
  return results;
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1100,height:740}});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(prime);
    // Chromium can give file:// a fresh storage area on reload (see save-transfer.js).
    const url = process.env.FF_TEST_URL || await require('./game-origin.cjs')();
    await page.goto(url+'?nointro&balanceSeed=simple',{timeout:150000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:120000});
    console.log(await page.evaluate(checkControls));
    const savedMode = () => page.evaluate(() => JSON.parse(localStorage.getItem('ff-settings-v1'))?.arcadeControls);
    assert.equal(await savedMode(),'simple','Simple was written before reload');
    await page.reload({timeout:150000});
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{timeout:120000});
    assert.equal(await savedMode(),'simple','Simple survived reload');
    assert.equal(await page.inputValue('#arcade-controls'),'simple');
    assert.equal(await page.isChecked('#bail-focus'),true);
    assert.match(await page.textContent('#title-controls'),/tap space on impact to bounce/i);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
