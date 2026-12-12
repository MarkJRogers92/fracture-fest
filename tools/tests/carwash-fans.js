// Acceptance test for 1.20 and 1.21: Meshy fans in the crowd, the Car Wash Safety stage, and the medic who
// jogs over to check on the rider after an Arcade crash.
// - Once the fans have unpacked, the plaza's front row has Meshy fans (all three kinds) in place of block figures.
//   A cheer plays their cheer clip, an "ooh" their ooh clip, and they settle back to idle afterwards.
// - Car Wash Safety: the mat lies in the foam pit at its front, middle or back, and the aim hint names which.
//   No foam cube is left on the mat. The kicker pops the rider clear of the cart, so they fly on their own:
//   the rider is airborne, a brace pressed late is graded, and the landing is graded against the mat.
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
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 }, skatepark: { medal: 'Gold', burden: 0 }, garage: { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=carwash-fans';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.waitForFunction(() => FF.Fans.ready, null, { timeout: 60000 });
    // 1.48: the medic no longer downloads on the title screen; this test plays whole runs in one go, so fetch her first
    await page.evaluate(() => FF.Medic.load());
    await page.waitForFunction(() => FF.Medic.loaded, null, { timeout: 60000 });

    // ---- fans ----
    const fans = await page.evaluate(() => {
      FF.advance(0.2, 30, false);
      const list = FF.Crowd.fans, seen = s => list.map(f => f.playing);
      const out = { n: list.length, kinds: [...new Set(list.map(f => f.kind))].length, embedded: document.querySelectorAll('script[id^=meshy-fan-]').length, idle: seen() };
      FF.Crowd.react('cheer'); FF.advance(1.0, 30, false); out.cheer = seen();
      FF.advance(6, 30, false); out.after = seen();
      FF.Crowd.react('ooh'); FF.advance(1.0, 30, false); out.ooh = seen();
      return out;
    });
    console.log('fans', JSON.stringify(fans));
    assert.ok(fans.n >= 3, `only ${fans.n} Meshy fans in the plaza crowd`);
    assert.equal(fans.kinds, fans.embedded, `the fans are not all ${fans.embedded} kinds`);
    assert.ok(fans.embedded >= 3, 'fewer than three fan kinds are embedded');
    assert.ok(fans.idle.every(p => p === 'idle'), 'fans are not idle before a reaction');
    assert.ok(fans.cheer.filter(p => p === 'cheer').length >= fans.n / 2, 'most fans did not cheer');
    assert.ok(fans.after.every(p => p === 'idle'), 'fans did not settle back to idle');
    assert.ok(fans.ooh.filter(p => p === 'ooh').length >= fans.n / 2, 'most fans did not ooh');

    // ---- cardboard signs: back rows only, all different, held overhead through a cheer and an ooh ----
    const signs = await page.evaluate(() => {
      const holders = FF.Crowd.people.filter(s => s.sign), v = new FF.THREE.Vector3();
      const lift = () => holders.map(s => v.set(0, 2.02, 0.13).applyMatrix4(s.sign.matrix).y - s.y);   // board centre above the feet
      const out = { n: holders.length, rows: holders.map(s => s.row), texts: holders.map(s => s.signText), fans: holders.filter(s => s.fan).length, idle: lift() };
      FF.Crowd.react('cheer'); FF.advance(0.8, 30, false); out.cheer = lift();
      FF.advance(6, 30, false); FF.Crowd.react('ooh'); FF.advance(0.8, 30, false); out.ooh = lift();
      return out;
    });
    console.log('signs', JSON.stringify(signs));
    assert.ok(signs.n >= 2 && signs.n <= 9, `${signs.n} sign holders in the plaza crowd`);
    assert.ok(signs.rows.every(r => r > 0), 'a sign holder stands in the front row');
    assert.equal(signs.fans, 0, 'a Meshy fan holds a sign');
    assert.equal(new Set(signs.texts).size, signs.n, 'two signs say the same thing');
    for (const k of ['idle', 'cheer', 'ooh']) assert.ok(signs[k].every(y => y > 1.7 && y < 2.6), `a sign is not held overhead (${k}: ${signs[k].map(y => y.toFixed(2))})`);

    // ---- the Car Wash in Safety ----
    const wash = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=safety]').click();
      document.querySelector('[data-course="carwash"]').click();
      FF.advance(0.05, 60, false);
      const lanes = [-1, 0, 1].map(l => { const m = FF.SafetyMat.place(l); return { z: m.z, side: FF.SafetyMat.side() }; });
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      const mat = { ...FF.SafetyMat.current }, hint = document.getElementById('hint').innerText;
      // before launch: the foam cubes have cleared out of the mat's footprint
      const W = FF.SafetyMat.W, L = FF.SafetyMat.L, cubes = { inside: 0, shown: 0 };
      FF.scene.traverse(o => {
        if (!o.userData?.washCube || !o.visible) return;
        cubes.shown++;
        if (Math.abs(o.position.x - mat.x) < W / 2 && Math.abs(o.position.z - mat.z) < L / 2) cubes.inside++;
      });
      // charge for the mat's distance, then brace late as the ground comes up
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = [0.08, 0.3, 0.52][mat.lane + 1]; FF.key('Space', 'keyup');
      let airborne = false, pressed = false;
      for (let i = 0; i < 2400 && ['rolling', 'ragdoll'].includes(FF.G.state); i++) {
        FF.advance(1 / 60, 60, false);
        if (FF.G.state === 'ragdoll' && FF.Aerial.airborne()) {
          airborne = true;
          if (!pressed && FF.Aerial.landIn() < 0.22) { FF.key('Space'); pressed = true; }
        }
      }
      FF.key('Space', 'keyup');
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      return { lanes, mat, hint, cubes, airborne, brace: FF.run.safe?.brace, target: FF.run.safe?.target?.grade, surfaces: Object.keys(FF.run.hits) };
    });
    console.log('wash', JSON.stringify({ ...wash, lanes: wash.lanes.map(l => l.z.toFixed(1) + ' ' + l.side) }));
    for (const l of wash.lanes) assert.ok(l.z > 9.4 && l.z < 15.3, `a Car Wash mat lane lies outside the pit (z ${l.z.toFixed(1)})`);
    assert.deepEqual(wash.lanes.map(l => l.side), ['at the front of the pit', 'mid-pit', 'at the back of the pit']);
    assert.match(wash.hint, /crash mat (at the front of the pit|mid-pit|at the back of the pit)/i);
    assert.ok(wash.airborne, 'the rider never flew clear of the cart at the Car Wash');
    assert.ok(wash.brace && wash.brace !== 'none', `a late brace was not graded (${wash.brace})`);
    assert.ok(['bull', 'mat', 'miss'].includes(wash.target), 'the Car Wash landing was not graded against the mat');

    assert.ok(wash.cubes.shown > 10, 'no foam cubes in the pit');
    assert.equal(wash.cubes.inside, 0, 'a foam cube sits on the crash mat');

    // ---- the medic checks on the rider after an Arcade crash ----
    const medic = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="loading-dock"]').click(); FF.advance(0.05, 60, false);
      const before = FF.Medic.visible;
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup');
      const tasks = new Set();
      for (let i = 0; i < 3000 && FF.G.state !== 'report'; i++) { FF.advance(1 / 60, 60, false); tasks.add(FF.Medic.task); }
      FF.advance(2, 30, false); tasks.add(FF.Medic.task);
      const p = FF.RB.pelvis.translation(), m = FF.Medic.root.position;
      return { before, tasks: [...tasks], task: FF.Medic.task, near: Math.hypot(p.x - m.x, p.z - m.z), visible: FF.Medic.visible, busy: FF.Medic.busy };
    });
    console.log('medic', JSON.stringify(medic));
    assert.equal(medic.before, false, 'the medic shows on an Arcade title screen');
    assert.ok(medic.tasks.includes('run'), 'the medic never ran to the rider');
    assert.equal(medic.task, 'tend');
    assert.ok(medic.visible && medic.near < 1.3, `the medic is not beside the rider (${medic.near.toFixed(2)} m)`);
    const back = await page.evaluate(() => { FF.key('KeyR'); FF.advance(0.3, 60, false); return { task: FF.Medic.task, visible: FF.Medic.visible }; });
    assert.deepEqual(back, { task: 'post', visible: false }, 'a retry did not send the medic away');

    // Simulate a slow front-row download on a fresh course. The old crowd
    // must stay put through the crash, with the new fans ready on retry.
    const late = await page.evaluate(() => {
      document.getElementById('coursesbtn').click();
      const ready = Object.getOwnPropertyDescriptor(FF.Fans, 'ready');
      Object.defineProperty(FF.Fans, 'ready', { configurable: true, value: false });
      try {
        document.querySelector('[data-course=skatepark]').click();
        FF.advance(.1, 60, false);
        document.getElementById('startbtn').click();
        FF.advance(.3, 60, false);
        FF.key('Space'); FF.advance(.2, 60, false); FF.key('Space', 'keyup');
      } finally { Object.defineProperty(FF.Fans, 'ready', ready); }
      const state = FF.G.state, course = FF.course.id;
      FF.advance(.1, 60, false);
      const midRun = FF.Crowd.fans.length;
      FF.key('KeyR'); FF.key('KeyR', 'keyup'); FF.advance(.2, 60, false);
      return { course, state, midRun, onRetry: FF.Crowd.fans.length };
    });
    console.log('late fans', late);
    assert.equal(late.course, 'skatepark');
    assert.equal(late.state, 'rolling');
    assert.equal(late.midRun, 0, 'late fans popped in and requested their shader during a crash');
    assert.ok(late.onRetry > 0, 'late fans stayed hidden on retry');

    assert.deepEqual(errors, []);
    console.log('PASS carwash-fans');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
