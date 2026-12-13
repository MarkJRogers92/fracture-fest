// Acceptance test for 1.27 to 1.30: the Safety Trials step guide, the goal and the throw at the edge.
// - The stage card in the menu lists the three steps: Start, Ride (stay seated, no bailing), Land.
// - In a run the hint lights one step at a time: Start while aiming, Ride once the cart rolls (with the stage's own
//   line), Land once the rider is thrown (hold brace as the ring turns green). The goal heads the Start step.
// - 1.28: on the Steps the rider is thrown clear of the cart at the edge, with a YOU'RE FLYING pop, and the rider
//   and the cart part. Medium launches still land on the mat's lanes.
// - On a stage that throws you (the crash-mat stages), Space on the approach does not start a brace: it shows a
//   NOT YET nudge instead, once. Space in the air still braces. On a stage you ride down (the parkade), Space on
//   the approach braces as before.
// - In Safety the air card drops its key row, since the guide says what the keys do.
// - 1.29: the Land step gives one instruction at a time: line up and feet down while flying, 'Hold Space now'
//   once the ring turns green (NOW!).
// - 1.30: the throw tumbles the rider forward. With no input they do not land upright; tipping back (↓) gets the feet
//   under them and softens the landing.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic', motion: false }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 }, skatepark: { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=safety-guide';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    const plaza = await page.evaluate(() => {
      const step = () => { const on = document.querySelector('#hint .sg-steps span.on'); return on ? on.textContent : null; };
      const line = () => document.getElementById('hint').textContent;
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      const card = [...document.querySelectorAll('#course-goals .trial-steps li')].map(li => li.textContent);
      const cardGoal = document.querySelector('#course-goals .trial-goal')?.textContent;
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      const aim = { step: step(), line: line(), goal: document.querySelector('#hint .sg-goal')?.textContent };
      FF.key('Space'); FF.advance(0.45, 60, false); FF.key('Space', 'keyup'); FF.advance(0.4, 60, false);
      const ride = { step: step(), line: line(), state: FF.G.state };
      // Arcade habit: press Space on the approach
      FF.key('Space'); FF.advance(0.2, 60, false);
      const nudge = { pop: document.getElementById('pop').textContent, braced: FF.G.braced, wants: FF.G.wantsBrace, state: FF.G.state };
      FF.key('Space', 'keyup'); FF.advance(1 / 60, 60, false);
      for (let i = 0; i < 600 && !(FF.G.state === 'ragdoll' && FF.Aerial.airborne()); i++) FF.advance(1 / 60, 60, false);
      const land = { step: step(), line: line(), state: FF.G.state, keys: getComputedStyle(document.getElementById('air-keys')).display, goal: !!document.querySelector('#hint .sg-goal'),
        pop: document.getElementById('pop').textContent, thrown: !!FF.run.thrownClear };
      FF.advance(0.5, 60, false);
      const r = FF.RB.pelvis.translation(), c = FF.cart.translation();
      land.apart = Math.hypot(r.x - c.x, r.y - c.y, r.z - c.z);
      // one instruction at a time: the hint switches to the brace once the ring turns green
      const ringEl = document.getElementById('brace-ring');
      for (let i = 0; i < 240 && !(FF.Aerial.airborne() && !ringEl.hidden && ringEl.dataset.state === 'now'); i++) FF.advance(1 / 60, 60, false);
      land.ring = ringEl.hidden ? '' : ringEl.dataset.state; land.label = ringEl.textContent;
      FF.advance(1 / 60, 60, false);
      land.now = line();
      FF.key('Space'); FF.advance(1 / 60, 60, false);
      land.wants = FF.G.wantsBrace;
      FF.key('Space', 'keyup');
      return { card, cardGoal, aim, ride, nudge, land };
    });
    console.log('plaza', JSON.stringify(plaza));
    assert.equal(plaza.card.length, 3, 'the stage card does not list three steps');
    assert.match(plaza.card[0], /Start/); assert.match(plaza.card[1], /Ride.*Just ride, press nothing/); assert.match(plaza.card[2], /Land.*brace as the ring turns green/i);
    assert.match(plaza.cardGoal, /Goal\s*Land on the crash mat with your rider/);
    assert.equal(plaza.aim.step, '1 Start');
    assert.match(plaza.aim.goal, /Goal\s*Land on the crash mat/);
    assert.equal(plaza.land.goal, false, 'the goal line stayed up in the air');
    assert.ok(plaza.land.thrown, 'the rider was not thrown clear at the edge');
    assert.match(plaza.land.pop, /YOU'RE FLYING!/);
    assert.ok(plaza.land.apart > 1.2, `the rider and the cart did not part (${plaza.land.apart.toFixed(2)} m apart)`);
    assert.match(plaza.aim.line, /Aim at the ✚ beacon/);
    assert.equal(plaza.ride.state, 'rolling');
    assert.equal(plaza.ride.step, '2 Ride');
    assert.match(plaza.ride.line, /Just ride, press nothing/);
    assert.match(plaza.ride.line, /no bailing in Safety/);
    assert.equal(plaza.nudge.state, 'rolling', 'Space on the approach bailed the rider out');
    assert.match(plaza.nudge.pop, /NOT YET/);
    assert.equal(plaza.nudge.braced, false, 'Space on the approach started a brace');
    assert.equal(plaza.nudge.wants, false);
    assert.equal(plaza.land.state, 'ragdoll');
    assert.equal(plaza.land.step, '3 Land');
    assert.match(plaza.land.line, /line up over the mat/);
    assert.match(plaza.land.line, /feet down/);
    assert.match(plaza.land.line, /then hold Space on the green ring/);
    assert.doesNotMatch(plaza.land.line, /Hold Space now/);
    assert.equal(plaza.land.ring, 'now', 'the ring never turned green before the landing');
    assert.match(plaza.land.label, /NOW!/);
    assert.match(plaza.land.now, /Hold Space now/);
    assert.doesNotMatch(plaza.land.now, /feet down/);
    assert.equal(plaza.land.keys, 'none', 'the air card still shows its key row in Safety');
    assert.equal(plaza.land.wants, true, 'Space in the air did not brace');

    // thrown clear, medium launches on the Steps still land along the mat's lanes (z from -1.7 to 3.7), further each time
    const spread = [];
    for (const charge of [0.3, 0.5, 0.7]) spread.push(await page.evaluate(charge => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
      for (let t = 0; t < 20 * 60 && FF.G.state === 'rolling'; t++) FF.advance(1 / 60, 60, false);
      let flew = false;
      for (let t = 0; t < 8 * 60 && FF.G.state === 'ragdoll'; t++) {
        FF.advance(1 / 60, 60, false);
        const a = FF.Aerial.airborne(); if (a) flew = true;
        if (flew && !a) { const h = FF.RB.head.translation(), p = FF.RB.pelvis.translation(); return { z: p.z, headUp: h.y > p.y }; }
      }
      return null;
    }, charge));
    console.log('spread', JSON.stringify(spread));
    const zs = spread.map(s => s?.z ?? null);
    assert.ok(zs.every(z => z !== null && z > -1.7 && z < 3.7), `a medium launch missed the mat's lanes (${zs})`);
    assert.ok(zs[0] < zs[1] && zs[1] < zs[2], `more charge did not fly further (${zs})`);

    // 1.30: the throw starts a forward tumble that nobody rights: with no input the rider does not land upright.
    // Tipping back with ↓ gets the feet under you, earns an upright landing and lets less of the hit through.
    const tip = [];
    for (const play of [false, true]) tip.push(await page.evaluate(play => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      // Control both the surface and the gold push range across attempts.
      FF.SafetyMat.place(0,'controlled-tip');
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.5; FF.key('Space', 'keyup');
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
    }, play));
    console.log('tip', JSON.stringify(tip));
    assert.ok(tip[0].maxLean > 0.8, `the throw did not tumble the rider forward (${tip[0].maxLean})`);
    assert.notEqual(tip[0].pose, 'upright', 'the rider landed upright with no input');
    assert.equal(tip[0].tipped, false);
    assert.ok(tip[1].tipped, 'holding an arrow did not tip the body');
    assert.ok(['upright', 'back'].includes(tip[1].pose), `tipping back did not bring the rider down safely (${tip[1].pose})`);
    assert.ok(['foot', 'back'].includes(tip[1].landed), `tipping back did not land feet or back first (${tip[1].landed})`);
    assert.equal(tip[0].gold,tip[1].gold);
    assert.ok(tip[1].perfect <= tip[1].landings,'a bounce must not regrade the landing');
    assert.ok(tip[1].hurt <= tip[0].hurt, `tipping back did not soften the landing (${tip[1].hurt} vs ${tip[0].hurt})`);

    // a stage you ride down: Space on the approach still braces
    const garage = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="garage"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      FF.key('Space'); FF.advance(0.3, 60, false); FF.key('Space', 'keyup'); FF.advance(0.4, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false);
      const out = { state: FF.G.state, wants: FF.G.wantsBrace, line: document.getElementById('hint').textContent };
      FF.key('Space', 'keyup');
      return out;
    });
    console.log('garage', JSON.stringify(garage));
    assert.equal(garage.state, 'rolling');
    assert.equal(garage.wants, true, 'Space on the parkade approach no longer braces');
    assert.match(garage.line, /EXIT/);

    // Arcade is untouched: Space on the approach still bails
    const arcade = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
      FF.key('Space'); FF.advance(0.3, 60, false); FF.key('Space', 'keyup'); FF.advance(0.4, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup');
      return { state: FF.G.state, steps: !!document.querySelector('#hint .sg-steps') };
    });
    console.log('arcade', JSON.stringify(arcade));
    assert.equal(arcade.state, 'ragdoll', 'Space no longer bails in Arcade');
    assert.equal(arcade.steps, false, 'the Safety guide shows in Arcade');
    assert.deepEqual(errors, []);
    console.log('safety-guide: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
