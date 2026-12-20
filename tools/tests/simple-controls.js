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
  ok(modes.options[0].value==='advanced' && el('title-controls').textContent.includes('Shift'),'manual pose on title');
  el('startbtn').click();
  mode('simple');
  ok(modes.value==='simple' && el('bail-focus').checked,'Simple available with focus');
  roll(.65);
  ok(G.bailFocusActive && el('huckPrompt').textContent==='HOLD SPACE','focused edge');
  down('Space'); fly();
  ok(G.wantsFlail && FF.Aerial.read().flail, 'held bail flails');
  down('ArrowUp'); step(7); up('ArrowUp'); step(2);
  ok(G.timeScale<.42,'first second slow');
  up('Space'); step(32);
  ok(FF.run.style.pose==='reach' && FF.run.style.poses===1 && !FF.run.style.held && !FF.run.style.rebounds,'high dive without brake');
  retry();
  ok(!FF.run.style.pose && !G.wantsFlail && !G.actionHeld,'clean retry');
  roll(.65);
  down('Space'); down('ArrowDown'); up('ArrowDown'); up('Space');
  ok(G.bailQueued && !G.actionHeld, 'early release queued');
  fly(); step(23);
  ok(FF.run.style.pose==='tuck' && FF.run.style.poses===1,'queued tuck');
  retry();
  mode('advanced');
  ok(!el('bail-focus').checked && !el('charge-prompt'),'original settings');
  roll(1.15);
  ok(!G.bailFocusActive, 'no forced focus');
  down('Space'); fly(); up('Space'); step(3);
  ok(!FF.run.style.pose && !G.wantsFlail, 'manual release');
  down('ShiftLeft'); down('ArrowRight'); step(23);
  ok(FF.run.style.pose==='kick' && FF.run.style.poses===1,'manual kick');
  up('ShiftLeft'); up('ArrowRight'); retry();
  mode('simple');
  ok(el('bail-focus').checked && !!el('charge-prompt'),'restore Simple');
  roll(.65);
  down('Space'); fly(); up('Space'); step(34);
  ok(FF.run.style.pose==='star' && FF.run.style.poses===1, 'starfish');
  step(220);
  ok(!FF.run.style.pose && !FF.run.style.rebounds, 'first impact ends pose');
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
    assert.match(await page.textContent('#title-controls'),/release to pose/i);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
