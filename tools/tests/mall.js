// Acceptance test for 1.51: Final Sale Mall, the seventh course.
// Sections (run all, or name some: node tools/tests/mall.js course rides glass content look):
//   course   the course button, the upper-floor start, the escalator belt adds speed, a fountain landing splashes
//   rides    every ride rides the escalator down and leaves the lip inside the lane at a sane speed
//   glass    panes break from a hard hit and not a soft one, three panes at most get physics chunks, retry and a
//            course change restore every pane, a replay shows the smash
//   content  SMASH scoring (none in Safety), challenges, contracts, Daily, Set Dressing slots, Safety stage 6,
//            Career contracts, ghost, Called Shot entry
//   look     spectators on the balconies or floor, lit shopfronts follow the clock, contact shadows
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const ALL = ['course', 'rides', 'glass', 'content', 'look'];
const want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failed = false;
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      localStorage.setItem('ff-course-records-v1', JSON.stringify({ plaza: { best: 1, cleared: Array.from({ length: 12 }, (_, i) => 'fixture' + i) } }));
    });
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=mall';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    // shared helpers inside the page
    await page.evaluate(() => {
      window.T = {
        toTitle() {
          for (let i = 0; i < 1400 && (FF.G.state === 'rolling' || FF.G.state === 'ragdoll'); i++) FF.advance(1 / 30, 30, false);   // let a run end first
          for (let i = 0; i < 6 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        },
        start({ course = 'mall', ride = 'cart', mode = 'arcade' } = {}) {
          T.toTitle();
          document.querySelector(`[data-mode=${mode}]`).click();
          const r = document.querySelector(`[data-ride=${ride}]`); if (r && !r.disabled) r.click();
          document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, false);
          document.getElementById('startbtn').click(); FF.advance(0.4, 60, false);
        },
        // launch with a charge, optionally bail when the window opens; returns what happened at the lip and after
        run({ charge = 0.7, bail = false, steer = 0, untilReport = true } = {}) {
          FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          let lip = null, maxSpeed = 0, pressed = false;
          if (steer) FF.key(steer > 0 ? 'ArrowRight' : 'ArrowLeft');
          for (let i = 0; i < 2400 && (FF.G.state === 'rolling' || !lip) && FF.G.state !== 'report'; i++) {
            FF.advance(1 / 120, 120, false);
            const t = FF.cart.translation(), v = FF.cart.linvel(), s = Math.hypot(v.x, v.y, v.z);
            maxSpeed = Math.max(maxSpeed, s);
            if (!lip && t.z >= FF.course.lip) lip = { speed: s, x: t.x, y: t.y };
            if (bail && !pressed && !cue.hidden && !cue.classList.contains('bail-soon') && !cue.classList.contains('bail-locked')) { pressed = true; FF.key('Space'); FF.key('Space', 'keyup'); }
          }
          if (steer) FF.key(steer > 0 ? 'ArrowRight' : 'ArrowLeft', 'keyup');
          let landZ = null;
          for (let i = 0; i < 600 && FF.G.state === 'ragdoll' && landZ == null; i++) { FF.advance(1 / 60, 60, false); if (!FF.Aerial.airborne()) landZ = FF.RB.pelvis.translation().z; }
          if (untilReport) for (let i = 0; i < 1400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          return { lip, maxSpeed, landZ, state: FF.G.state, surfaces: [...(FF.run?.surfaces || [])] };
        },
      };
    });
    const section = async (name, fn) => {
      if (!want.includes(name)) return;
      try { await fn(); console.log(`${name}: PASS`); } catch (e) { failed = true; console.log(`${name}: FAIL ${e.message}`); }
    };

    await section('course', async () => {
      const r = await page.evaluate(() => {
        T.toTitle();
        if (document.getElementById('venue-drawer').hidden) document.getElementById('venue-change').click();
        const button = document.querySelector('[data-course="mall"]');
        if (!button) return { button: false };
        const out = { button: !button.hidden && button.getBoundingClientRect().width > 0 };
        T.start();
        const s = FF.cart.translation();
        Object.assign(out, { id: FF.course.id, name: FF.course.name, startY: s.y, ground: FF.course.groundAt(s.x, s.z), top: FF.MALL.TOP });
        FF.Mall.belt = false; out.off = T.run({ charge: 0.7, untilReport: false });
        T.start(); FF.Mall.belt = true; out.on = T.run({ charge: 0.7 });
        // fountain: try launches until one lands in it
        out.fountain = null;
        for (const charge of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) for (const bail of [false, true]) {
          if (out.fountain) break;
          T.start(); FF.Mall.splashes = 0;
          const r = T.run({ charge, bail });
          if (r.surfaces.includes('Fountain')) out.fountain = { charge, bail, splashes: FF.Mall.splashes, gimmick: FF.run.gimmick };
        }
        return out;
      });
      console.log(JSON.stringify(r));
      assert.ok(r.button, 'mall course button visible');
      assert.equal(r.id, 'mall'); assert.equal(r.name, 'Final Sale Mall');
      assert.ok(Math.abs(r.startY - r.top) < 0.4 && Math.abs(r.ground - r.top) < 0.01, 'starts on the upper floor');
      assert.ok(r.on.lip && r.off.lip, 'reached the lip');
      assert.ok(r.on.lip.speed >= r.off.lip.speed + 1, `belt adds speed: ${r.on.lip.speed.toFixed(2)} vs ${r.off.lip.speed.toFixed(2)}`);
      assert.equal(r.on.state, 'report');
      assert.ok(r.fountain, 'some launch lands in the fountain');
      assert.ok(r.fountain.splashes > 0, 'fountain splashes');
      assert.deepEqual(r.fountain.gimmick, { title: 'FOUNTAIN GEYSER', pts: 1500 });
    });

    await section('rides', async () => {
      const r = await page.evaluate(() => ['cart', 'wheelchair', 'wagon', 'chair', 'gurney'].map(ride => {
        T.start({ ride }); const got = FF.Vehicles.current.id;
        const x = T.run({ charge: 0.7, untilReport: false });
        return { ride, got, lip: x.lip };
      }));
      console.log(JSON.stringify(r));
      for (const x of r) {
        assert.equal(x.got, x.ride, `${x.ride} selected`);
        assert.ok(x.lip, `${x.ride} reached the lip`);
        assert.ok(Math.abs(x.lip.x) < 2.5, `${x.ride} leaves inside the lane (x ${x.lip.x.toFixed(2)})`);
        assert.ok(x.lip.speed > 4 && x.lip.speed < 14, `${x.ride} lip speed ${x.lip.speed.toFixed(2)}`);
      }
    });

    await section('glass', async () => {
      const r = await page.evaluate(() => {
        const out = {};
        T.start();
        const G = FF.Glass, bodies = () => { let n = 0; FF.world.forEachRigidBody(b => { if (b.isEnabled()) n++; }); return n; };
        out.panes = G.panes.length;
        const key = G.panes.find(k => k.startsWith('esc-L'));
        const pane = G.info(key);
        // soft contact: a body pushed into the pane at 2 m/s
        const probe = speed => {
          const b = FF.cart; b.setTranslation({ x: pane.x + 0.9, y: pane.y, z: pane.z }, true); b.setLinvel({ x: -speed, y: 0, z: 0 }, true);
          for (let i = 0; i < 60; i++) FF.advance(1 / 120, 120, false);
        };
        FF.G.state = 'ragdoll';   // free the cart so it can be thrown at the pane
        probe(2); out.soft = G.broken.slice();
        probe(6); out.hard = G.broken.slice();
        out.paneHidden = !G.info(key).visible; out.paneSolid = G.info(key).solid;
        out.chunks = G.info(key).chunks.map(c => ({ visible: c.visible, dynamic: c.dynamic, speed: c.speed }));
        const before = bodies();
        for (const k of G.panes.filter(k => k !== key).slice(0, 4)) G.break(k);
        out.broken5 = G.broken.length; out.chunked = G.chunked; out.extraBodies = bodies() - before + G.info(key).chunks.length;
        FF.key('KeyR'); FF.advance(0.3, 60, false);
        out.afterRetry = { broken: G.broken.length, whole: G.panes.every(k => G.info(k).visible && G.info(k).solid && G.info(k).chunks.every(c => !c.visible && !c.collides)) };
        G.break(key); FF.advance(0.1, 60, false);
        T.start({ course: 'plaza' }); T.start({ course: 'mall' });
        out.afterSwap = { broken: G.broken.length, whole: G.panes.every(k => G.info(k).visible && G.info(k).solid) };
        // replay of a smash
        T.start(); FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup');
        FF.advance(0.5, 60, false); G.break(key, null, { x: -5, y: 0, z: 0 });
        for (let i = 0; i < 1400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        document.getElementById('replaybtn').click(); FF.advance(0.1, 60, false);
        const slider = document.getElementById('replay-time');
        slider.value = slider.max; slider.dispatchEvent(new Event('input')); FF.advance(0.05, 60, false);
        out.replay = { paneHidden: !G.info(key).visible, chunksVisible: G.info(key).chunks.filter(c => c.visible).length, spray: G.sprayCount };
        document.getElementById('replay-back')?.click(); FF.advance(0.1, 60, false);
        return out;
      });
      console.log(JSON.stringify(r));
      assert.ok(r.panes >= 10 && r.panes <= 14, `pane count ${r.panes}`);
      assert.equal(r.soft.length, 0, 'a soft contact does not break');
      assert.equal(r.hard.length, 1, 'a hard hit breaks one pane');
      assert.ok(r.paneHidden && !r.paneSolid, 'broken pane hidden and not solid');
      assert.ok(r.chunks.length >= 4 && r.chunks.length <= 6, 'four to six chunks');
      assert.ok(r.chunks.every(c => c.visible && c.dynamic), 'chunks shown and dynamic');
      assert.ok(r.chunks.some(c => c.speed > 0.2), 'chunks moving');
      assert.equal(r.broken5, 5); assert.equal(r.chunked, 3);
      assert.ok(r.extraBodies <= 25, `extra bodies ${r.extraBodies}`);
      assert.deepEqual(r.afterRetry, { broken: 0, whole: true });
      assert.deepEqual(r.afterSwap, { broken: 0, whole: true });
      assert.ok(r.replay.paneHidden && r.replay.chunksVisible >= 4 && r.replay.spray > 0, 'replay shows the smash');
    });

    await section('content', async () => {
      const r = await page.evaluate(() => {
        const out = {};
        const G = FF.Glass, launch = () => { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup'); FF.advance(0.4, 60, false); };
        const smash = key => { FF.run.chain = 0; FF.run.hype = 0; const i = G.info(key), before = FF.run.score; G.break(key, { x: i.x, y: i.y, z: i.z }); return FF.run.score - before; };
        // Arcade: a SMASH card with points, the shop window worth more than a balustrade
        T.start(); launch();
        const cards = () => [...document.querySelectorAll('#feed .card b')].map(b => b.textContent);
        out.arcade = { esc: smash('esc-L2'), window: smash('window-1'), card: cards().includes('SMASH'), surface: FF.run.surfaces.has('Glass'), glass: FF.run.glass.size };
        // challenges and contracts resolve against built run records
        const blank = () => ({ surfaces: new Set(), hits: {}, glass: new Set(), tricks: [], injuries: [] });
        const meet = {
          wish: Object.assign(blank(), { surfaces: new Set(['Fountain']) }),
          window: Object.assign(blank(), { glass: new Set(['window-0']) }),
          aisle5: Object.assign(blank(), { glass: new Set(['esc-L0', 'esc-R1', 'kiosk']) }),
        };
        out.challenges = FF.courseChallenges.mall.map(c => ({ id: c.id, name: c.name, pass: !!c.test(meet[c.id], 0), fail: !!c.test(blank(), 0) }));
        const flip = { kinds: ['flip'], landing: 'STUCK IT' };
        const cmeet = {
          'clearance-sale': Object.assign(blank(), { glass: new Set(['esc-L0']), tricks: [flip] }),
          'coin-toss': Object.assign(blank(), { surfaces: new Set(['Fountain']), tricks: [flip] }),
          'food-fight': Object.assign(blank(), { hits: { 'Food court table': 2, 'Food court chair': 1, 'Pretzel kiosk': 1 }, airFlailSeconds: 0.4 }),
        };
        out.contracts = FF.Contracts.list('mall').map(c => ({ id: c.id, name: c.name, pass: c.goals.every(g => g.met(cmeet[c.id], 0)), fail: c.goals.every(g => g.met(blank(), 0)) }));
        // Daily: some date from the mall's first day picks it, with a target and a set on the Daily row
        let day = null;
        for (let i = 0; i < 200 && !day; i++) { const d = new Date(2026, 11, 12 + i), p = FF.Daily.plan(FF.Daily.dateKey(d)); if (p.course === 'mall') day = p; }
        out.daily = day && { date: day.date, target: day.target, set: FF.Dressing.describe(day.date, 'mall') };
        out.beforeJoin = [...Array(60)].some((_, i) => FF.Daily.plan(FF.Daily.dateKey(new Date(2026, 9, 13 + i))).course === 'mall');
        out.slots = (FF.Dressing.SLOTS.mall || []).map(s => ({ id: s.id, x: s.x, z: s.z, ground: FF.course.groundAt(s.x, s.z) }));
        // Safety stage 6: locked until a Car Wash medal, its mat inside the fountain
        const st = FF.Safety.stage('mall');
        out.stage = st && { number: st.number, previous: st.previous, carNext: FF.Safety.stage('carwash').next, locked: !FF.Safety.isUnlocked('mall') };
        const rec = JSON.parse(localStorage.getItem('ff-safety-records-v1') || '{}');
        localStorage.setItem('ff-safety-records-v1', JSON.stringify({ ...rec, carwash: { medal: 'Bronze', burden: 4 } }));
        out.stage.unlocked = FF.Safety.isUnlocked('mall');
        // Safety: glass still breaks and counts as a hit surface, but scores nothing
        T.start({ mode: 'safety' }); launch();
        out.safety = { pts: smash('esc-R2'), broken: G.broken.length, surface: FF.run.surfaces.has('Glass'), card: cards().filter(c => c === 'SMASH').length };
        T.toTitle(); document.querySelector('[data-mode=arcade]').click(); FF.advance(0.05, 60, false);
        out.mats = [];
        for (let i = 0; i < 4; i++) { T.start({ mode: 'safety' }); const m = FF.SafetyMat.current; out.mats.push(m && { x: m.x, z: m.z }); }
        T.toTitle(); document.querySelector('[data-mode=arcade]').click(); FF.advance(0.05, 60, false);
        // Career chapter 4 and Called Shot
        out.career = FF.Career.CONTRACTS.filter(c => c.course === 'mall' || c.id === 'wishing-well')
          .map(c => [c.id, c.course, c.ch, c.mode, c.goals.length]);
        out.called = FF.CalledShot.ODDS.mall ? Object.keys(FF.CalledShot.ODDS.mall) : null;
        // ghost: a finished mall run is raced on the next attempt
        T.start(); T.run({ charge: 0.7 }); T.start(); out.ghost = FF.Ghost.best;
        return out;
      });
      console.log(JSON.stringify(r));
      assert.ok(r.arcade.esc > 0 && r.arcade.window > r.arcade.esc, `SMASH points: escalator ${r.arcade.esc}, window ${r.arcade.window}`);
      assert.ok(r.arcade.card, 'SMASH card shown'); assert.ok(r.arcade.surface, 'glass is a hit surface'); assert.equal(r.arcade.glass, 2);
      assert.equal(r.safety.pts, 0, 'no SMASH points in Safety'); assert.equal(r.safety.card, 0, 'no SMASH card in Safety');
      assert.ok(r.safety.broken === 1 && r.safety.surface, 'glass breaks and counts in Safety');
      assert.deepEqual(r.challenges.map(c => c.name), ['Make a Wish', 'Window Shopping', 'Clean-up on Aisle 5']);
      assert.ok(r.challenges.every(c => c.pass && !c.fail), 'challenges pass on a met record and fail on a blank one');
      assert.deepEqual(r.contracts.map(c => c.name), ['Clearance Sale', 'Coin Toss', 'Food Fight']);
      assert.ok(r.contracts.every(c => c.pass && !c.fail), 'contracts resolve');
      assert.ok(r.daily && r.daily.target >= 5000 && r.daily.set, `a Daily on the mall with a target and a set: ${JSON.stringify(r.daily)}`);
      assert.equal(r.beforeJoin, false, 'no mall shifts before its first day');
      assert.equal(r.slots.length, 3, 'three Set Dressing slots');
      assert.ok(r.slots.every(s => Math.abs(s.ground) < 0.01), 'slots sit on the tile floor');
      assert.deepEqual({ ...r.stage }, { number: 6, previous: 'carwash', carNext: 'mall', locked: true, unlocked: true });
      const F = { x: 0, z: 11, r: 3.5 };
      for (const m of r.mats) {
        assert.ok(m, 'a mat on the mall');
        for (const [dx, dz] of [[-1.15, -1.5], [1.15, -1.5], [-1.15, 1.5], [1.15, 1.5]]) assert.ok(Math.hypot(m.x + dx - F.x, m.z + dz - F.z) < F.r - 0.2, `mat corner inside the fountain (${m.x.toFixed(2)}, ${m.z.toFixed(2)})`);
        assert.ok(Math.abs(m.x) - 1.15 > 0.42, 'mat clear of the jet plinth');
      }
      assert.ok(new Set(r.mats.map(m => Math.sign(m.x))).size === 2, 'the mat changes side between attempts');
      // The old Wishing Well save slot now tracks Steel Rain on the construction site.
      assert.deepEqual(r.career, [
        ['final-sale', 'mall', 4, 'arcade', 3],
        ['wishing-well', 'site', 4, 'arcade', 3],
        ['shopfitter', 'mall', 4, 'arcade', 3],
      ]);
      assert.ok(r.called, 'Called Shot has a mall entry');
      assert.ok(r.ghost && r.ghost.frames > 10, 'the next mall attempt races a ghost');
    });

    await section('look', async () => {
      await page.evaluate(() => { T.start(); });
      await page.waitForFunction(() => FF.Fans.ready, null, { timeout: 90000 });
      const r = await page.evaluate(() => {
        T.start(); FF.advance(0.5, 30, true);
        const M = FF.MALL, people = FF.Crowd.people.map(s => ({ x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2) }));
        const fans = FF.Crowd.fans.length;
        // lit shop interiors (their shaded copies too) follow the clock
        const mats = new Set();
        FF.courseGroup.traverse(o => { if (o.isMesh && o.material?.userData?.mallShop) mats.add(o.material); });
        const read = mode => { FF.Lighting.setMode(mode); FF.advance(3, 30, true); return [...mats].map(m => m.emissiveIntensity); };
        const day = read('day'), dusk = read('dusk'); FF.Lighting.setMode('auto'); FF.advance(0.5, 30, true);
        const c = FF.Look.debug().contacts, ride = c.list.find(e => e.name === 'ride');
        return { top: M.TOP, half: M.HALF, people, fans, shops: mats.size, day, dusk, contacts: c.count, ride: ride && { y: ride.y, ground: FF.course.groundAt(ride.x, ride.z) } };
      });
      const floor = r.people.filter(s => Math.abs(s.y) < 0.1), balcony = r.people.filter(s => Math.abs(s.y - r.top) < 0.1);
      console.log(`  crowd ${r.people.length} (${floor.length} floor, ${balcony.length} balcony), fans ${r.fans}, ${r.shops} shop materials ${r.day[0]} -> ${r.dusk[0]}, contacts ${r.contacts}`);
      assert.ok(r.people.length >= 12, `at least 12 spectators (${r.people.length})`);
      assert.equal(floor.length + balcony.length, r.people.length, `every spectator stands on the floor or a balcony: ${JSON.stringify(r.people.filter(s => Math.abs(s.y) >= 0.1 && Math.abs(s.y - r.top) >= 0.1))}`);
      assert.ok(balcony.length >= 4 && floor.length >= 4, 'spectators on the floor and on the balconies');
      assert.ok(r.people.every(s => Math.abs(s.x) > r.half + 2), 'nobody in the play lane');
      assert.ok(r.fans >= 1, 'front-row fans');
      assert.ok(r.shops >= 3, 'lit shop interiors');
      r.day.forEach((d, i) => assert.ok(r.dusk[i] > d + 0.2, `shop ${i}: ${d} at midday, ${r.dusk[i]} at dusk`));
      assert.ok(r.contacts >= 6 && r.ride && Math.abs(r.ride.y - r.ride.ground) < 0.4, `contact shadows (${r.contacts}, ride ${JSON.stringify(r.ride)})`);
    });

    if (errors.length) { failed = true; console.log('page errors:', errors.slice(0, 5).join(' | ')); }
  } finally {
    await browser.close();
  }
  console.log(failed ? 'mall: FAIL' : 'mall: PASS');
  process.exit(failed ? 1 : 0);
})();
