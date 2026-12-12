// Recorded events and single-sample stepping in full, clipped and best-run replay.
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
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=bail-at-lip';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 180000 });
    const run = async best => page.evaluate(best => {
      FF.manualFrames = true;
      const click = id => document.getElementById(id).click();
      click(best ? 'startbtn' : 'againbtn'); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 1; FF.key('Space', 'keyup');
      const cue = document.getElementById('huckCue');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 120, 120, false);
        if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.key('Space', 'keyup'); break; }
      }
      for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
      // Inject a distinct, overtly higher-scoring trick into just the first recording.
      if (best) { FF.Replay.trick('Test spin', 500, 0.1); FF.run.score += 10000000; }
      for (let i = 0; i < 1800 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      click('replaybtn');
      return { huck: FF.run.huck, count: FF.run.injuries.length, score: FF.run.score,
        moments: [...document.querySelectorAll('[data-moment]')].map(el => el.dataset.moment) };
    }, best);
    const first = await run(true);
    console.log('first', first);
    assert.ok(first.huck);
    for (const name of ['release', 'apex', 'hit']) assert.ok(first.moments.includes(name), 'missing moment ' + name);
    const checks = await page.evaluate(() => {
      const read = () => ({ sim: FF.Replay.sim, y: FF.RV.pelvis.g.position.y, paused: !FF.Replay.playing, attached: FF.Replay.riderAttached, xray: FF.G.xrayOn });
      const jump = key => { document.querySelector('[data-moment="' + key + '"]').click(); return read(); };
      const release = jump('release'), apex = jump('apex');
      document.getElementById('replay-prev').click(); const prev = read();
      document.getElementById('replay-next').click(); const back = read();
      FF.key('Period'); const next = read(); FF.key('Comma'); const same = read();
      const hit = jump('hit'), xray = document.querySelector('[data-moment=xray]') && jump('xray');
      const count = document.querySelectorAll('#replay-pulses i').length;
      return { release, apex, prev, back, next, same, hit, xray, count };
    });
    console.log('jumps', checks);
    const { release, apex, prev, back, next, same, hit, xray, count } = checks;
    assert.ok(release.paused && !release.attached && apex.paused && hit.paused);
    assert.ok(release.sim < apex.sim && apex.sim < hit.sim && count > 0);
    assert.ok(apex.y >= prev.y && apex.y >= next.y && prev.sim < apex.sim && next.sim > apex.sim);
    assert.deepEqual(apex, back);
    assert.deepEqual(apex, same);
    if (xray) assert.ok(xray.xray && xray.paused);
    for (const [width, height] of [[1280, 720], [390, 664], [320, 568], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => FF.camera.aspect === innerWidth / innerHeight);
      const layout = await page.evaluate(() => {
        // Rotate a device after recording. A side-on, wide landscape take used to
        // leave the rider outside the frame on a narrow portrait screen.
        document.querySelector('[data-moment=apex]').click();
        FF.camera.updateMatrixWorld();
        const actor = FF.RV.chest.g.position.clone().project(FF.camera);
        const consoleEl = document.querySelector('.replay-console');
        const buttons = [...document.querySelectorAll('#replay-play,#replay-prev,#replay-next,[data-moment]')];
        return { actorX: +actor.x.toFixed(2), actorY: +actor.y.toFixed(2), height: consoleEl.offsetHeight, fits: consoleEl.scrollWidth <= consoleEl.clientWidth + 1,
          touch: buttons.every(b => b.offsetWidth >= 40 && b.offsetHeight >= 40 && b.getBoundingClientRect().bottom <= innerHeight) };
      });
      console.log(width, layout);
      assert.ok(Math.abs(layout.actorX) < 0.75 && Math.abs(layout.actorY) < 0.55, 'rider out of frame at ' + width);
      assert.ok(layout.fits && layout.touch && layout.height < height * 0.45);
    }
    const final = await page.evaluate(() => {
      const click = id => document.getElementById(id).click();
      click('replay-tools'); const expanded = document.getElementById('replay-camera').offsetWidth > 0;
      click('replay-bail'); click('replay-press');
      const press = document.getElementById('replay-impact').textContent;
      for (const id of ['prev', 'next']) {
        const [lo, hi] = FF.Replay.span;
        FF.Replay.seek(id === 'prev' ? lo : hi); click('replay-' + id);
        const t = Number(document.getElementById('replay-time').value);
        if (Math.abs(t - (id === 'prev' ? lo : hi)) > .01) throw new Error('escaped clip bounds');
      }
      click('replay-full'); click('replay-back');
      return { expanded, press, active: FF.Replay.active, score: FF.run.score, count: FF.run.injuries.length };
    });
    assert.deepEqual(final, { expanded: true, press: 'Bail pressed', active: false, score: first.score, count: first.count });
    await run(false);
    const best = await page.evaluate(() => {
      const el = id => document.getElementById(id);
      el('replay-best').click();
      const shown = !el('replay-trick').hidden;
      el('replay-trick').click();
      return { shown, label: el('replay-mode').textContent };
    });
    assert.ok(best.shown && best.label.includes('Test spin'), 'trick follows selected run ' + JSON.stringify(best));
    // A boosted long flight pulls the live camera out to include the projected
    // landing. Replay should make the rider legible at the peak without a cut.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => FF.camera.aspect === innerWidth / innerHeight);
    const flight = await page.evaluate(() => {
      const el = id => document.getElementById(id);
      el('replay-back').click(); el('coursesbtn').click();
      FF.Mutators.toggle('moon'); FF.Mutators.toggle('rocket');
      document.querySelector('[data-course="loading-dock"]').click();
      document.querySelector('[data-ride="cart"]').click();
      el('startbtn').click(); FF.advance(.5, 60, false);
      FF.key('Space'); FF.advance(.4, 60, false); FF.G.charge = .88; FF.key('Space', 'keyup');
      const cue = el('huckCue');
      for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 120, 120, false);
        if (!cue.hidden && !cue.classList.contains('bail-soon')) break;
      }
      FF.key('Space'); FF.advance(.24, 60, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 2000 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      el('replaybtn').click(); document.querySelector('[data-moment=apex]').click();
      const { camera, Replay } = FF, at = Number(el('replay-time').value);
      const screen = () => {
        camera.updateMatrixWorld();
        const chest = FF.RV.chest.g.position;
        return { x: chest.clone().project(camera).x, fov: camera.fov,
          halfHeight: chest.distanceTo(camera.position) * Math.tan(camera.fov * Math.PI / 360) };
      };
      const peak = screen();
      let largestStep = 0, prev;
      for (let tick = -90; tick <= 90; tick++) {
        Replay.seek(at + tick / 60);
        if (prev) largestStep = Math.max(largestStep, Math.abs(camera.fov - prev));
        prev = camera.fov;
      }
      const view = el('replay-camera');
      document.querySelector('[data-moment=apex]').click();
      view.value = 'wide'; view.dispatchEvent(new Event('change')); const wide = camera.fov;
      view.value = 'director'; view.dispatchEvent(new Event('change'));
      return { peak, largestStep, wide, restored: screen() };
    });
    console.log('long flight', flight);
    assert.ok(Math.abs(flight.peak.x) < .24 && flight.peak.halfHeight < 5.4, 'rider too small or too far off center');
    assert.ok(flight.largestStep < 1, 'abrupt change in field of view');
    assert.equal(flight.wide, 54);
    assert.deepEqual(flight.peak, flight.restored);
    assert.deepEqual(errors, []);
    console.log('PASS replay moments, frame stepping, clip bounds and session-best trick');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
