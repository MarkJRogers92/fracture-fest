// Exercise the shipped scoring path, with a new profile and no balanceSeed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const baselines = new Map();
    for (const [hz, aimSec, daily] of [[60,.5,false],[30,2.5,false],[120,.5,false],[144,2.5,false],[60,2.5,false],[60,.5,true],[60,2.5,true]]) {
      const page = await browser.newPage({ timezoneId:'UTC', viewport: {width: 800, height: 480} });
      page.on('pageerror', e => errors.push(e.message));
      // Hold the daily seed and timezone stable even across midnight.
      if (daily) await page.clock.setFixedTime(new Date('2026-12-13T12:00:00Z'));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic', motion:false }));
        localStorage.setItem('ff-tutorial-v1','done');
      });
      await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro', {timeout: 120000});
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, {timeout:120000});
      const result = await page.evaluate(({hz,aimSec,daily}) => {
        FF.manualFrames = true;
        document.querySelector('[data-mode=arcade]').click();
        document.getElementById(daily ? 'dailybtn' : 'startbtn').click();
        FF.advance(aimSec, hz, false);
        if (FF.G.state !== 'aim' || FF.G.simT !== 0 || !!FF.Daily.active !== daily) throw Error('Aim advanced the run or wrong mode launched');
        FF.key('Space');
        FF.advance(.5, hz, false);
        const charge = FF.G.charge;
        FF.key('Space','keyup');
        const cue = document.getElementById('huckCue');
        let bailed = false;
        for (let i = 0; i < 60 * hz && FF.G.state !== 'report'; i++) {
          FF.advance(1/hz,hz,false);
          if (!bailed && FF.G.state === 'rolling' && !cue.hidden && !cue.classList.contains('bail-soon')) {
            FF.key('Space'); FF.key('Space','keyup'); bailed = true;
          }
        }
        return { state:FF.G.state, charge, bailed, huck:!!FF.run.huck, score:FF.run.score,
          injuries:FF.run.injuries.map(i => [i.part,i.tier]), surfaces:[...FF.run.surfaces] };
      }, {hz,aimSec,daily});
      console.log(hz+' Hz', aimSec, daily ? 'Daily' : 'Plaza', JSON.stringify(result));
      assert.equal(result.state,'report');
      assert.ok(result.bailed && result.huck && result.score > 0);
      if (!baselines.has(daily)) baselines.set(daily, result);
      assert.deepEqual(result, baselines.get(daily));
      await page.close();
    }
    assert.deepEqual(errors, []);

    // Temporary 2.5 calibration pass. Use the existing game controls to find
    // reproducible inputs for the new launch pose. All acceptance tests still run.
    if (!process.env.FF_TEST_SHARD) {
      async function probe(seed, fn) {
        const page=await browser.newPage({viewport:{width:640,height:440}});
        try {
          await page.addInitScript(seed=>{
            localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:seed==='wayfinding'}));
            const entry={medal:'Gold',burden:0};
            if(seed==='wayfinding')localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: entry, 'loading-dock': entry, skatepark: entry, garage: entry, carwash: entry }));
            if(seed==='airport')localStorage.setItem('ff-course-records-v1', JSON.stringify({ plaza:{ best:1, cleared:['a','b','c','d'] } }));
          },seed);
          await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed='+seed,{timeout:120000});
          await page.waitForFunction(()=>window.FF && FF.G.state==='title',null,{timeout:120000});
          await page.evaluate(()=>{FF.manualFrames=true});
          await fn(page);
        }finally{await page.close()}
      }
      const line=(...args)=>console.log('LINE',JSON.stringify(args));
      const powers=[.85,.8,.9,1,.75,.95,.7,.65,.6,.55,.5,.45,.4,.35,.3,.25,.2,.1,.82,.87,.92,.98,.79,.93];
      await probe('called',async page=>{
        const MOVES = {
  none: [[], false], backflip: [['ArrowDown'], true], frontflip: [['ArrowUp'], true],
  diagonal: [['ArrowDown', 'ArrowRight'], true],
};
const LONG = /×2 · LONG SHOT/;
const ODDS_TEXT = {
  plaza: { hands: LONG, tailbone: LONG, knees: LONG },
  'loading-dock': { feet: /×1\.25 · SAFE BET/, knees: LONG },
};
const CASES = [
  { course: 'plaza', want: 'hands', move: 'backflip', charge: 0.83, hit: true },
  { course: 'plaza', want: 'tailbone', move: 'backflip', hit: true },
  { course: 'loading-dock', want: 'feet', move: 'frontflip', hit: true },
  { course: 'loading-dock', want: 'knees', move: 'diagonal', charge: 1, hit: true },
  { course: 'plaza', want: 'knees', move: 'none', hit: false },
];


        const ride=([course, want, keys, hold, charge]) => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click();
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        const targets = FF.CalledShot.TARGETS;
        FF.CalledShot.start(() => (targets.indexOf(want) + 0.5) / targets.length);
        const chip = document.getElementById('called-chip');
        const aimChip = { hidden: chip.hidden, text: chip.textContent, state: chip.dataset.state };
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); if (!hold) FF.key('Space', 'keyup'); for (const k of keys) FF.key(k); break; }
        }
        // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
        for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
        const call = document.getElementById('air-call');
        let released = false, sawCall = '';
        for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!call.hidden && call.dataset.k) sawCall ||= call.textContent;
          if (!released && !call.hidden && call.dataset.k === 'want') { released = true; for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup'); }
        }
        if (!released) { for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup'); }
        const endChip = { text: chip.textContent, state: chip.dataset.state };
        const called = { ...FF.run.called };
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const row = document.querySelector('#report .row.called');
        return { aimChip, endChip, sawCall, called, row: row ? { text: row.textContent.replace(/\s+/g, ' ').trim(), hit: row.classList.contains('hit') } : null };
      }
        for(const c of CASES) {
          let found=false;
          for(const move of new Set([c.move,'diagonal','frontflip','backflip'])) {
            for(const power of powers){
              const r=await page.evaluate(ride,[c.course,c.want,...MOVES[move],power]);
              if (r.called.hit===c.hit && (!c.hit||r.sawCall)) {line('shot',c.want,move,power,r.called.landed,c.hit);found=true;break}
            }
            if(found)break;
          }
          if(!found)line('unreachable',c.want);
        }
      });
      await probe('dress',async page=>{
        const helpers = () => {
      window.toTitle = () => { for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); } };
      window.startOn = (mode, course) => {
        toTitle();
        document.querySelector(`[data-mode=${mode}]`).click(); document.querySelector(`[data-course="${course}"]`).click();
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      };
      window.propState = () => FF.Dressing.entries.map(e => ({ slot: e.slot, prop: e.prop, on: !!e.body?.isEnabled(), visible: e.pr.mesh.visible }));
      window.panelState = () => {
        const p = document.getElementById('dress-panel');
        return { hidden: p.hidden, rows: [...p.querySelectorAll('[data-slot]')].map(b => ({ pressed: b.getAttribute('aria-pressed'), prop: b.dataset.prop, text: b.textContent })) };
      };
      window.playRun = (charge, how) => {
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 60, 60, false);
          if (how === 'front' && !cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('ArrowUp'); break; }
        }
        // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
        for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
        for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
        FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup');
        const dress = FF.run.dress ? { ...FF.run.dress } : null, surfaces = [...FF.run.surfaces];
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const section = [...document.querySelectorAll('#report h4')].find(h => h.textContent.toUpperCase() === 'SET DRESSING');
        const contract = [...document.querySelectorAll('.stunt-contract-report li')].map(li => li.textContent.replace(/\s+/g, ' ').trim());
        return { dress, surfaces, contract, score: FF.run.score, section: !!section, rows: [...document.querySelectorAll('#report .row.dress')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), tag: document.querySelector('#report .case-venue')?.textContent.includes('Dressed set') };
      };
    };
    await page.evaluate(helpers);

    
        for(const prop of ['mattress','carts','wet','combo']) {
          let found=false;
          for(const move of ['nobail','front']){
            for(const power of powers){
              const d=await page.evaluate(([p,c,how])=>{
                FF.Dressing.set('plaza',p==='combo'?{landing:'mattress',floor:'wet',bollards:'carts'}:{landing:p,floor:p,bollards:p});
                startOn('arcade','plaza');
                return playRun(c,how).dress;
              },[prop,power,move]);
              if(prop==='mattress'?d.bounces>=2&&d.bouncePts>=600:prop==='carts'?d.restocked>=2500:prop==='wet'?d.slide>=.6&&d.slidePts>=540:d.double>=1500&&d.paid.length>=2){
                line('dress',prop,power,move,d.bounces,d.slide,d.restocked,d.double);found=true;break
              }
            }
            if(found)break;
          }
          if(!found)line('unreachable',prop);
        }
      });
      await probe('wayfinding',async page=>{
        await page.evaluate(()=>document.querySelector('[data-mode=safety]').click());
        const ride = async (id, offset = 0, mode = 'timed') => page.evaluate(({ id, mode, offset }) => {
      const { key, G } = FF, click = q => document.querySelector(q).click();
      if (mode === 'retry') click('#againbtn');
      else {
        if (G.state === 'report') click('#coursesbtn');
        click('[data-ride=' + (id === 'ramp' ? 'wheelchair' : 'cart') + ']');
        click('[data-course=' + id + ']');
        click(mode === 'ordinary' ? '#startbtn' : '#ts-open');
      }
      FF.advance(0.12, 60, false);
      if (G.state !== 'aim') throw new Error('No aim screen on ' + id);
      let power = id === 'garage' ? 0.18 : id === 'skatepark' ? 0.64 : 0.6;
      if (id === 'garage') G.aimYaw = -0.42;
      if (FF.SafetyMat.current) {
        const m = FF.SafetyMat.place(id === 'mall' ? 1 : 0, 'badge-' + id), s = FF.course.start;
        G.aimYaw = Math.atan2(m.x - s.x, m.z - s.z);
        const [lo, hi] = FF.SafetyMat.power();
        power = (lo + hi) / 2;
      }
      key('Space'); FF.advance(1 / 60, 60, false); G.charge = power + offset; key('Space', 'keyup');
      let held = false, braced = false, tip = false;
      const cues = new Set();
      for (let frame = 0; frame < 1900 && G.state !== 'report'; frame++) {
        const z = FF.cart.translation().z, air = G.state === 'ragdoll' && FF.Aerial.airborne();
        const braking = id === 'garage' ? mode === 'early' || mode === 'ordinary' || z >= -9 :
          id === 'ramp' && (mode === 'early' || z < 9 || z >= 16);
        if (held !== braking) key('ShiftLeft', braking ? 'keydown' : 'keyup');
        held = braking;
        if (!braced && air && FF.SafetyMat.current && FF.Aerial.landIn() < 0.2) { key('Space'); braced = true; }
        if (id === 'plaza' && air && !tip) { key('ArrowDown'); tip = true; }
        if (tip && FF.run.skillTrial.tip > 0.16) key('ArrowDown', 'keyup');
        const call = document.querySelector('#ts-call')?.textContent;
        if (call) cues.add(call);
        FF.advance(1 / 60, 60, false);
      }
      key('ShiftLeft', 'keyup'); key('Space', 'keyup'); key('ArrowDown', 'keyup');
      const s = FF.run.skillTrial;
      return {
        state: G.state, medal: FF.Safety.assess(id, FF.run, G.furthestZ).medal,
        mask: s?.mask, credits: s?.summary?.credits, badges: FF.TrialSkills.records()[id],
        coach: s?.summary?.coach, cues: [...cues], report: document.querySelector('#ts-result')?.textContent,
      };
    }, { id, mode, offset });
    
        for(const id of ['skatepark','plaza','loading-dock','carwash','mall']){
          for(const offset of [0,.02,-.02,.04,-.04,.06,-.06,.08,-.08,.1,-.1,.12,-.12]){
            const a=await ride(id,offset);
            line('badge',id,offset,a.medal,a.mask,a.badges,a.coach);
            if(a.mask===7&&a.badges===15)break;
          }
        }
      });
      await probe('airport',async page=>{
        const runs=await page.evaluate(()=>{
          const step = (dt, fps = 60) => FF.advance(dt, fps, false);
      const click = id => document.getElementById(id).click();
      const select = id => document.querySelector('[data-course="'+id+'"]').click();
      select('airport'); step(0.1);
      const { Airport, Destruction } = FF, out = { course:FF.course.id, panes:Airport.glass.panes.length };
      const cases = FF.courseGroup.children.filter(mesh => mesh.name === 'tagged-suitcase');
      const before = cases.map(mesh => mesh.position.clone());
      step(0.4);
      out.circulating = cases.filter((mesh, i) => mesh.position.distanceTo(before[i]) > 0.35).length;
      function launch(charge, bail = false, belt = true) {
        Airport.belt = belt;
        click(FF.G.state === 'title' ? 'startbtn' : 'againbtn'); step(0.4);
        const ride = FF.Vehicles.current.id;
        FF.key('Space'); step(1/60); FF.G.charge = charge; FF.key('Space', 'keyup');
        let lip = null, pressed = false;
        for (let i=0; i<2200 && FF.G.state !== 'report'; i++) {
          const fps = FF.G.state === 'rolling' ? 120 : 40;
          step(1/fps,fps);
          const p = FF.cart.translation();
          if (p.z >= 0 && lip === null) {
            const v = FF.cart.linvel(); lip = Math.hypot(v.x, v.y, v.z);
          }
          if (bail && !pressed && FF.G.state === 'rolling' && p.z > -0.7) {
            FF.key('Space'); FF.key('Space','keyup'); pressed = true;
          }
        }
        const broken = Destruction.info().targets.filter(t => !t.solid && !t.visible).map(t => t.kind);
        return { ride, lip, broken, state:FF.G.state, surfaces:[...FF.run.surfaces], glass:[...FF.run.glass], score:FF.run.score };
      }
      
          const rows=[];
          for (const bail of [true,false]) for (const c of [.75,1,.9,.8,.7,.6,.65,.95,.85,.55,.5]) {
            const r=launch(c,bail);rows.push([bail,c,r.broken,r.glass]);
            if (bail?r.broken.includes('gate')&&r.glass.length:r.broken.includes('luggage'))break;
          }
          return rows;
        });line('airport',runs)
      });
      await probe('trick-a',async page=>{
        for(const power of [1,.95,.9,.85,.8,.75,.7,.65,.6,.55,.5]){
          const t=await page.evaluate(async power=>{
            for(let i=0;i<4&&FF.G.state!=='title';i++){document.getElementById('coursesbtn').click();FF.advance(.05,60,false)}
            const get = id => document.getElementById(id), step = () => FF.advance(1/60, 60, false);
      document.querySelector('[data-mode=arcade]').click();
      document.querySelector('[data-course=skatepark]').click();
      get('startbtn').click(); FF.advance(.3,60,false);
      FF.key('Space'); step(); FF.G.charge = power; FF.key('Space','keyup');
      const cue = get('huckCue');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        step();
        if (!cue.hidden && !cue.classList.contains('bail-soon')) {
          FF.key('Space'); FF.key('ArrowUp'); break;
        }
      }
      for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) step();
      for (let i = 0; i < 400 && FF.G.state === 'ragdoll' && (FF.Aerial.airborne() || i < 6); i++) step();
      FF.key('ArrowUp','keyup'); FF.key('Space','keyup');
      for (let i = 0; i < 1800 && FF.G.state !== 'report'; i++) {
        if (!get('bounce-coach').hidden && !FF.run.style.rebounds) { FF.key('ShiftLeft'); FF.key('ShiftLeft','keyup'); }
        step();
      }
      
            return FF.run.tricks;
          },power);
          line('trick',power,t);if(t.length)break;
        }
      });
      await probe('safety-guide',async page=>{
        for(const power of [.5,.48,.52,.45,.55,.4,.6,.35,.65,.3,.7]){
          const tip = [];
    for (const play of [false, true]) tip.push(await page.evaluate(([play,power]) => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      // Control both the surface and the gold push range across attempts.
      FF.SafetyMat.place(0,'controlled-tip');
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = power; FF.key('Space', 'keyup');
      for (let t = 0; t < 20 * 60 && FF.G.state === 'rolling'; t++) FF.advance(1 / 60, 60, false);
      for (let t = 0; t < 120 && !FF.Aerial.airborne(); t++) FF.advance(1 / 60, 60, false);
      const yaw = FF.G.aimYaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
      let held = '', tipped = false, maxLean = -1;
      for (let t = 0; t < 6 * 60 && FF.Aerial.airborne(); t++) {
        const h = FF.RB.head.translation(), p = FF.RB.pelvis.translation(), n = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z);
        const uy = (h.y - p.y) / n, lean = ((h.x - p.x) * fx + (h.z - p.z) * fz) / n;
        maxLean = Math.max(maxLean, lean);
        const want = !play ? '' : lean > 0.15 || (uy < 0.5 && lean > -0.2) ? 'ArrowDown' : lean < -0.55 ? 'ArrowUp' : '';
        if (want !== held) { if (held) FF.key(held, 'keyup'); if (want) FF.key(want); held = want; }
        const ring = document.getElementById('brace-ring');
        if (!FF.G.wantsBrace && !ring.hidden && ring.dataset.state === 'now') FF.key('Space');
        FF.advance(1 / 60, 60, false);
        if (FF.Aerial.tipping()) tipped = true;
      }
      if (held) FF.key(held, 'keyup');
      for (let k = 0; k < 30; k++) FF.advance(1 / 60, 60, false);
      FF.key('Space', 'keyup');
      for (let k = 0; k < 240 && FF.G.state === 'ragdoll'; k++) FF.advance(1 / 60, 60, false);
      const hurt = FF.run.injuries.reduce((sum, i) => sum + i.tier, 0);
      return { play, tipped, gold:FF.run.rescue?.gold, perfect:FF.run.safe?.perfect, landings:FF.run.safe?.landings, maxLean: +maxLean.toFixed(2), pose: FF.run.safe?.pose, landed: FF.run.safe?.landing, hurt };
    }, [play,power]));
    
          line('tip',power,tip);
          if(tip[0].maxLean>.8&&tip[0].pose!=='upright'&&['upright','back'].includes(tip[1].pose)&&['foot','back'].includes(tip[1].landed)&&tip[1].hurt<=tip[0].hurt)break;
        }
      });
    }

  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
