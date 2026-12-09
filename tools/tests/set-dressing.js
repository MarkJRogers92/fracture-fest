// Acceptance test for Set Dressing (Arcade, Civic Center Steps).
// - The aim screen shows the panel and three slot markers in Arcade on the plaza, and nothing in Safety or on
//   another course. Tab moves between slots, ↑ / ↓ changes the prop, and the panel and the world follow.
// - Props not in the layout have no physics body and are hidden; props in it have a live body and are visible.
// - The layout survives a retry and a reload, and a dressed layout gets its own record key ("+dressed").
// - Playing: a mattress on the halfway landing bounces a rider who doesn't bail and pays at least one bounce;
//   cart rows hit by a full-charge front flip pay RE-STOCKED. Both show in the report under SET DRESSING.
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
        for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
        FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup');
        const dress = FF.run.dress ? { ...FF.run.dress } : null, surfaces = [...FF.run.surfaces];
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const section = [...document.querySelectorAll('#report h4')].find(h => h.textContent === 'SET DRESSING');
        return { dress, surfaces, score: FF.run.score, section: !!section, rows: [...document.querySelectorAll('#report .row.dress')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), tag: document.querySelector('#report .meta')?.textContent.includes('Dressed set') };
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
      startOn('arcade', 'loading-dock');
      const dock = { panel: panelState().hidden, markers: FF.Dressing.markers.some(m => m.group.visible), suffix: FF.Dressing.suffix() };
      return { retry, retryOn, safety, dock };
    });
    log.push(['kept', kept]);
    assert.deepEqual(kept.retry, { landing: 'mattress', floor: 'carts', bollards: 'none' }, 'layout survives a retry');
    assert.equal(kept.retryOn, 1 + 4, 'one mattress and four carts on after the retry');
    assert.deepEqual(kept.safety, { panel: true, props: 0, markers: false, suffix: '' }, 'Safety: no panel, no props');
    assert.deepEqual(kept.dock, { panel: true, markers: false, suffix: '' }, 'other courses: no panel');
    await boot(); await page.evaluate(helpers);
    const reloaded = await page.evaluate(() => { startOn('arcade', 'plaza'); return { layout: { ...FF.Dressing.layout() }, on: propState().filter(p => p.on).length }; });
    assert.deepEqual(reloaded.layout, { landing: 'mattress', floor: 'carts', bollards: 'none' }, 'layout survives a reload');
    assert.equal(reloaded.on, 5);

    // ---- playing: the mattress bounces, the cart rows scatter ----
    const bounce = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'mattress', floor: 'mattress', bollards: 'mattress' }); startOn('arcade', 'plaza'); return playRun(0.8, 'nobail'); });
    log.push(['bounce', bounce.dress, bounce.rows]);
    assert.ok(bounce.surfaces.includes('Mattress'), 'rider hit the mattress');
    assert.ok(bounce.dress.bounces >= 1 && bounce.dress.bouncePts >= 600, `bounced and paid (${bounce.dress.bounces}, ${bounce.dress.bouncePts})`);
    assert.ok(bounce.section && bounce.tag, 'report has a SET DRESSING section and a Dressed set tag');
    assert.ok(bounce.rows.some(r => /Bounce house · \d+ bounce/.test(r)), 'report row names the bounces');

    const carts = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'carts', floor: 'carts', bollards: 'carts' }); startOn('arcade', 'plaza'); return playRun(1.0, 'front'); });
    log.push(['carts', carts.dress, carts.rows]);
    assert.ok(carts.dress.restocked >= 2500, `RE-STOCKED paid (${carts.dress.restocked})`);
    assert.ok(carts.rows.some(r => /Re-stocked/.test(r)));

    const empty = await page.evaluate(() => { FF.Dressing.set('plaza', { landing: 'none', floor: 'none', bollards: 'none' }); startOn('arcade', 'plaza'); return playRun(0.55, 'nobail'); });
    log.push(['empty', empty.dress, empty.surfaces]);
    assert.equal(empty.dress, null, 'an empty layout is a plain run');
    assert.ok(!empty.surfaces.includes('Mattress') && !empty.surfaces.includes('Cart row'), 'switched-off props never touch the rider');
    assert.equal(empty.section, false);
    assert.deepEqual(errors, []);
  } finally {
    for (const l of log) console.log(JSON.stringify(l));
    await browser.close();
  }
  console.log('set-dressing: ok');
})().catch(error => { console.error(error); process.exit(1); });
