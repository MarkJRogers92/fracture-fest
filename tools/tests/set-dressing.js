// Acceptance test for Set Dressing (Arcade and Daily Shift; Civic Center Steps, Freight Yard, Skyline Parkade).
// - The aim screen shows the panel and three slot markers in Arcade on the plaza, and nothing in Safety or on
//   a course without slots. Tab moves between slots, ↑ / ↓ changes the prop, and the panel and the world follow.
// - The Freight Yard and the Skyline Parkade have their own three slots and markers.
// - A wet floor pays SLIP 'N' SLIDE for a slide across it. A soft slide can stay below
//   the damage threshold, so verify the contact with the actual Rapier floor collider.
// - Daily Shift on a dressed course: the card names today's set, the panel is read-only, and the set is the one
//   picked from the date.
// - 1.18: two different props paying in one run add DOUBLE BOOKING; a prop stunt contract checks the props.
// - Props not in the layout have no physics body and are hidden; props in it have a live body and are visible.
// - The layout survives a retry and a reload, and a dressed layout gets its own record key ("+dressed").
// - Playing: a mattress on the halfway landing bounces a rider who doesn't bail and pays at least one bounce;
//   cart rows hit by an 80% straight run pay RE-STOCKED. Both show in the report under SET DRESSING.
// - An empty layout never touches a mattress, and Safety on the same course has no props.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const log = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=dress';
    const boot = async () => {
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
      await page.evaluate(() => { FF.manualFrames = true; });
    };
    await boot();
    await page.evaluate(() => localStorage.removeItem('ff-dressing-v1'));   // start from an empty layout, then boot clean
    await boot();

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
        const wetFloors = FF.Dressing.entries.filter(e => e.pr.wet && e.body?.isEnabled()).map(e => e.body.collider(0));
        const rider = new Set(Object.values(FF.RB).map(b => b.handle));
        let wetContact = false;
        for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!wetContact) for (const floor of wetFloors) {
            FF.world.contactPairsWith(floor, other => {
              if (!rider.has(other.parent()?.handle)) return;
              FF.world.contactPair(floor, other, manifold => {
                if (manifold.numSolverContacts() > 0) wetContact = true;
              });
            });
          }
        }
        FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup');
        const dress = FF.run.dress ? { ...FF.run.dress } : null, surfaces = [...FF.run.surfaces];
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const section = [...document.querySelectorAll('#report h4')].find(h => h.textContent.toUpperCase() === 'SET DRESSING');
        const contract = [...document.querySelectorAll('.stunt-contract-report li')].map(li => li.textContent.replace(/\s+/g, ' ').trim());
        return { dress, surfaces, wetContact, contract, score: FF.run.score, section: !!section, rows: [...document.querySelectorAll('#report .row.dress')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), tag: document.querySelector('#report .case-venue')?.textContent.includes('Dressed set') };
      };
    };
    await page.evaluate(helpers);

    // ---- the aim screen ----
    const aim = await page.evaluate(() => {
      startOn('arcade', 'plaza');
      const before = { panel: panelState(), markers: FF.Dressing.markers.map(m => m.group.visible), props: propState(), key: FF.Dressing.suffix() };
      FF.key('ArrowDown'); FF.key('ArrowDown', 'keyup');                      // slot 1: mattress
      FF.key('Tab'); FF.key('Tab', 'keyup');
      FF.key('ArrowDown'); FF.key('ArrowDown', 'keyup'); FF.key('ArrowDown'); FF.key('ArrowDown', 'keyup');   // slot 2: cart row
      FF.advance(0.1, 60, false);
      return { before, after: { panel: panelState(), props: propState(), layout: { ...FF.Dressing.layout() }, key: FF.Dressing.suffix(), hud: document.getElementById('hud-course').textContent, aimYaw: FF.G.aimYaw, camView: FF.Dressing.view() } };
    });
    log.push(['aim', aim.after.layout, aim.after.hud]);
    assert.equal(aim.before.panel.hidden, false, 'panel shows while aiming on the plaza');
    assert.equal(aim.before.panel.rows.length, 3);
    assert.deepEqual(aim.before.markers, [true, true, true], 'three slot markers while aiming');
    assert.ok(aim.before.props.every(p => !p.on && !p.visible), 'empty layout: no prop has a body, none is shown');
    assert.equal(aim.before.key, '');
    assert.deepEqual(aim.after.layout, { landing: 'mattress', floor: 'carts', bollards: 'none' });
    assert.deepEqual(aim.after.panel.rows.map(r => r.pressed), ['false', 'true', 'false'], 'Tab moved to slot 2');
    assert.deepEqual(aim.after.panel.rows.map(r => r.prop), ['mattress', 'carts', 'none']);
    assert.equal(aim.after.aimYaw, 0, '↑ / ↓ do not steer while dressing');
    assert.ok(aim.after.camView && Math.abs(aim.after.camView.z - 11.9) < 0.01, 'the aim camera looks at the slot being changed');
    for (const p of aim.after.props) {
      const want = (p.slot === 'landing' && p.prop === 'mattress') || (p.slot === 'floor' && p.prop === 'carts');
      assert.equal(p.on, want, `${p.slot}/${p.prop} body ${want ? 'on' : 'off'}`);
      assert.equal(p.visible, want, `${p.slot}/${p.prop} ${want ? 'shown' : 'hidden'}`);
    }
    assert.equal(aim.after.key, '+dressed');
    assert.match(aim.after.hud, /Dressed/);

    // ---- retry and reload keep the layout; Safety and other courses show nothing ----
    const kept = await page.evaluate(() => {
      FF.key('KeyR'); FF.key('KeyR', 'keyup'); FF.advance(0.2, 60, false);
      const retry = { ...FF.Dressing.layout() }, retryOn = propState().filter(p => p.on).length;
      startOn('safety', 'plaza');
      const safety = { panel: panelState().hidden, props: propState().filter(p => p.on || p.visible).length, markers: FF.Dressing.markers.some(m => m.group.visible), suffix: FF.Dressing.suffix() };
      startOn('arcade', 'skatepark');
      const park = { panel: panelState().hidden, markers: FF.Dressing.markers.some(m => m.group.visible), suffix: FF.Dressing.suffix() };
      const courses = {};
      for (const id of ['loading-dock', 'garage']) {
        startOn('arcade', id);
        courses[id] = { slots: panelState().rows.map(r => r.text.replace(/^\d · /, '').replace(/(Empty|Mattress|Cart row|Wet floor)$/, '')), markers: FF.Dressing.markers.map(m => m.group.visible) };
      }
      return { retry, retryOn, safety, park, courses };
    });
    log.push(['kept', kept]);
    assert.deepEqual(kept.retry, { landing: 'mattress', floor: 'carts', bollards: 'none' }, 'layout survives a retry');
    assert.equal(kept.retryOn, 1 + 4, 'one mattress and four carts on after the retry');
    assert.deepEqual(kept.safety, { panel: true, props: 0, markers: false, suffix: '' }, 'Safety: no panel, no props');
    assert.deepEqual(kept.park, { panel: true, markers: false, suffix: '' }, 'a course without slots: no panel');
    assert.deepEqual(kept.courses['loading-dock'], { slots: ['Below the dock', 'Yard floor', 'Far yard'], markers: [true, true, true] });
    assert.deepEqual(kept.courses.garage, { slots: ['Under the kicker', 'Pit floor', 'Pit exit'], markers: [true, true, true] });
    // Assert the actual write, then boot from those bytes to test the layout's reload separately.
    const savedLayout = await page.evaluate(() => localStorage.getItem('ff-dressing-v1'));
    assert.match(savedLayout, /"landing":"mattress","floor":"carts"/);
    await page.addInitScript(value => localStorage.setItem('ff-dressing-v1', value), savedLayout);
    await boot();
    await page.evaluate(helpers);
    const reloaded = await page.evaluate(() => {
      startOn('arcade', 'plaza');
      return { layout: { ...FF.Dressing.layout() }, on: propState().filter(p => p.on).length };
    });
    assert.deepEqual(reloaded.layout, { landing: 'mattress', floor: 'carts', bollards: 'none' }, 'layout survives a reload');
    assert.equal(reloaded.on, 5);

    // ---- playing: the mattress bounces, the cart rows scatter ----
    const bounce = await page.evaluate(() => {
      FF.Dressing.set('plaza', { landing: 'mattress', floor: 'mattress', bollards: 'mattress' });
      localStorage.setItem('ff-arcade-contracts-v1:plaza', JSON.stringify({ selected: 'soft-furnishings', cleared: [] }));
      // A fast pass clips the edge after the stairs. Keep that contact
      // check and use the lower trajectory for the two-bounce contract.
      startOn('arcade', 'plaza');
      const fast = playRun(0.8, 'nobail');
      if(!fast.surfaces.includes('Mattress'))throw Error('Fast run missed the mattress');
      startOn('arcade', 'plaza');
      const run = playRun(0.5, 'nobail');
      localStorage.removeItem('ff-arcade-contracts-v1:plaza');
      return run;
    });
    log.push(['bounce', bounce.dress, bounce.rows]);
    assert.ok(bounce.surfaces.includes('Mattress'), 'rider hit the mattress');
    assert.ok(bounce.dress.bounces >= 2 && bounce.dress.bouncePts >= 600, `bounced and paid (${bounce.dress.bounces}, ${bounce.dress.bouncePts})`);
    assert.ok(bounce.section && bounce.tag, 'report has a SET DRESSING section and a Dressed set tag');
    assert.ok(bounce.rows.some(r => /Bounce house · \d+ bounce/.test(r)), 'report row names the bounces');
    assert.ok(bounce.contract.includes('Met Bounce off a mattress twice (place one with Tab)'), `the Soft Furnishings contract counts the bounces (${bounce.contract})`);

    const carts = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'carts', floor: 'carts', bollards: 'carts' }); startOn('arcade', 'plaza'); return playRun(0.8, 'nobail'); });
    log.push(['carts', carts.dress, carts.rows]);
    assert.ok(carts.dress.restocked >= 2500, `RE-STOCKED paid (${carts.dress.restocked})`);
    assert.ok(carts.rows.some(r => /Re-stocked/.test(r)));

    const wet = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'wet', floor: 'wet', bollards: 'wet' }); startOn('arcade', 'plaza'); return playRun(0.85, 'nobail'); });
    log.push(['wet', wet.dress, wet.rows]);
    assert.ok(wet.wetContact, 'rider contacted a wet floor collider');
    assert.ok(wet.dress.slide >= 0.6 && wet.dress.slidePts >= 540, `slid and paid (${wet.dress.slide.toFixed(2)} m, ${wet.dress.slidePts})`);
    assert.ok(wet.rows.some(r => /Slip 'n' slide · \d\.\d m/.test(r)), 'report row names the slide');

    const combo = await page.evaluate(() => {
      FF.Dressing.set('plaza', { landing: 'mattress', floor: 'wet', bollards: 'carts' });
      startOn('arcade', 'plaza');
      return playRun(0.95, 'nobail');
    });
    log.push(['combo', combo.dress.paid, combo.dress.double, combo.rows]);
    assert.ok(combo.dress.paid.length >= 2 && combo.dress.double >= 1500, `two props paid DOUBLE BOOKING (${combo.dress.paid}, ${combo.dress.double})`);
    assert.ok(combo.rows.some(r => /Double booking/.test(r)), 'report row for the combo');

    const empty = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'none', floor: 'none', bollards: 'none' }); startOn('arcade', 'plaza'); return playRun(0.55, 'nobail'); });
    log.push(['empty', empty.dress, empty.surfaces]);
    assert.equal(empty.wetContact, false, 'empty floor has no spill contact');
    assert.equal(empty.dress, null, 'an empty layout is a plain run');
    assert.ok(!empty.surfaces.some(s => /Mattress|Cart row|Wet floor|Caution sign/.test(s)), 'switched-off props never touch the rider');
    assert.equal(empty.section, false);
    assert.deepEqual(errors, []);

    // ---- Daily Shift: a day whose shift is on a dressed course, with the clock fixed to that day ----
    const day = await page.evaluate(() => {
      const d = new Date(2027, 0, 1, 12);
      for (let i = 0; i < 60; i++, d.setDate(d.getDate() + 1)) {
        const p = FF.Daily.plan(FF.Daily.dateKey(d));
        if (FF.Dressing.SLOTS[p.course]) return { time: d.getTime(), date: p.date, course: p.course, set: { ...FF.Dressing.dailyLayout(p.date, p.course) }, describe: FF.Dressing.describe(p.date, p.course) };
      }
      return null;
    });
    assert.ok(day, 'a dressed shift within 60 days');
    assert.ok(Object.values(day.set).filter(p => p !== 'none').length >= 2, 'a shift set has at least two props');
    await page.close();
    const dailyPage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    dailyPage.on('pageerror', error => errors.push(error.message));
    await dailyPage.clock.setFixedTime(day.time);
    await dailyPage.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    await dailyPage.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await dailyPage.waitForFunction(() => Boolean(window.FF), null, { timeout: 120000, polling: 100 });
    await dailyPage.evaluate(() => { FF.manualFrames = true; });
    const shift = await dailyPage.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click();
      const card = document.querySelector('.daily-set')?.textContent ?? '';
      document.getElementById('dailybtn').click(); FF.advance(0.3, 60, false);
      const layout = { ...FF.Dressing.layout() };
      FF.key('Tab'); FF.key('Tab', 'keyup'); FF.key('ArrowDown'); FF.key('ArrowDown', 'keyup'); FF.advance(0.1, 60, false);
      const panel = document.getElementById('dress-panel');
      return { card, course: FF.course.id, layout, after: { ...FF.Dressing.layout() }, header: panel.querySelector('.dp-h')?.textContent, hidden: panel.hidden,
        on: FF.Dressing.entries.filter(e => e.body?.isEnabled()).map(e => e.slot + '/' + e.prop), hud: document.getElementById('hud-course').textContent };
    });
    log.push(['daily', day.date, day.course, day.set, shift.card]);
    await dailyPage.close();
    assert.equal(shift.course, day.course);
    assert.equal(shift.card, `Today's set · ${day.describe}`, 'the Daily card names the set');
    assert.deepEqual(shift.layout, day.set, "the shift plays the date's set");
    assert.deepEqual(shift.after, day.set, 'the set cannot be changed during a shift');
    assert.equal(shift.hidden, false);
    assert.match(shift.header, /^TODAY'S SET/);
    assert.match(shift.hud, /Daily shift · .* · Dressed/);
    for (const [slot, prop] of Object.entries(day.set)) if (prop !== 'none') assert.ok(shift.on.includes(`${slot}/${prop}`), `${slot}/${prop} has a body in the shift`);
    assert.deepEqual(errors, []);
  } finally {
    for (const l of log) console.log(JSON.stringify(l));
    await browser.close();
  }
  console.log('set-dressing: ok');
})().catch(error => { console.error(error); process.exit(1); });
