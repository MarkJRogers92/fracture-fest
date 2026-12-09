// Acceptance test for 1.26: the medic's gurney after a knockout.
// - A run that ends in a knockout: the medic runs over pushing a gurney, checks on the rider, lifts them onto it and
//   wheels them away, then stops. The rider lies on the mattress the whole way, and the gurney goes where she goes.
// - A run without a knockout brings no gurney.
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
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic', motion: false })));
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=medic-gurney';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => FF.Medic.load());
    await page.waitForFunction(() => FF.Medic.loaded, null, { timeout: 60000 });

    const crash = (knockout, charge) => page.evaluate(({ knockout, charge }) => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="loading-dock"]').click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.4, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
      for (let i = 0; i < 600 && FF.G.state !== 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
      if (knockout) FF.setFace('ko');
      for (let i = 0; i < 3000 && FF.G.state !== 'report'; i++) FF.advance(1 / 60, 60, false);
      const tasks = [], g = FF.Medic.gurney.position, m = FF.Medic.root.position;
      let wheelFrom = null, onBed = true, worst = 0, followed = true, hiddenWhileCarrying = false, frames = 0;
      for (let i = 0; i < 20 * 60 && FF.Medic.busy; i++) {
        FF.advance(1 / 60, 60, false); frames++;
        const task = FF.Medic.task;
        if (tasks.at(-1) !== task) tasks.push(task);
        if (FF.Medic.carrying && !FF.Medic.gurney.visible) hiddenWhileCarrying = true;
        if (task === 'wheel') {
          wheelFrom ??= { x: m.x, z: m.z };
          const p = FF.RB.pelvis.translation(), flat = Math.hypot(p.x - g.x, p.z - g.z), up = p.y - g.y;
          worst = Math.max(worst, flat);
          if (flat > 0.45 || up < 0.8 || up > 1.2) onBed = false;
          if (Math.hypot(m.x - g.x, m.z - g.z) > 2.2) followed = false;
        }
      }
      return { face: FF.face, state: FF.G.state, carrying: FF.Medic.carrying, gurney: FF.Medic.gurney.visible, tasks, onBed, worst, followed, hiddenWhileCarrying,
        wheeled: wheelFrom ? Math.hypot(m.x - wheelFrom.x, m.z - wheelFrom.z) : 0, busy: FF.Medic.busy, seconds: frames / 60 };
    }, { knockout, charge });

    const ko = await crash(true, 0.7);
    console.log('knockout', JSON.stringify(ko));
    assert.equal(ko.state, 'report');
    assert.ok(ko.carrying, 'a knockout did not bring the gurney');
    assert.equal(ko.hiddenWhileCarrying, false, 'the gurney vanished while in use');
    const order = ['lift', 'wheel', 'gone'].map(t => ko.tasks.indexOf(t));
    assert.ok(order.every(i => i >= 0) && order[0] < order[1] && order[1] < order[2], `the carry-off did not run in order (${ko.tasks})`);
    assert.ok(ko.onBed, `the rider slid off the gurney while wheeled (${ko.worst.toFixed(2)} m off its middle)`);
    assert.ok(ko.followed, 'the gurney did not stay with the medic');
    assert.ok(ko.wheeled > 3, `the medic barely wheeled the rider away (${ko.wheeled.toFixed(2)} m)`);
    assert.equal(ko.busy, false, 'the medic never finished');

    // a run that ends awake: no gurney (try a few launches, since a hard landing can knock the rider out on its own)
    let awake = null;
    for (const charge of [0.1, 0.3, 0.5]) { awake = await crash(false, charge); console.log('no knockout', charge, JSON.stringify(awake)); if (awake.face !== 'ko') break; }
    assert.notEqual(awake.face, 'ko', 'every test launch ended in a knockout');
    assert.equal(awake.carrying, false, 'a gurney came without a knockout');
    assert.equal(awake.gurney, false, 'a gurney turned up without a knockout');
    assert.deepEqual(errors, []);
    console.log('medic-gurney: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
