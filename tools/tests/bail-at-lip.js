// Acceptance test for bailing at the lip (1.31.1).
// On every Crash Arcade course a bail pressed in the bail window, or in the get-ready beat before it, locks in and
// the rider leaves the cart at the lip: the top step, the dock edge, the roll-in lip, the roof edge, the Car Wash
// kicker or the foot of the Mercy ramp. Never on the approach or the in-run. A press in the window is still a perfect
// bail, a press in the get-ready beat is still too early, and on the Car Wash the perfect bail flies higher (and lands in the foam pit or beyond).
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=bail-at-lip';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    const plan = [['cart', 'plaza'], ['cart', 'loading-dock'], ['cart', 'skatepark'], ['cart', 'garage'], ['cart', 'carwash'], ['wheelchair', 'carwash'], ['wheelchair', 'ramp']];
    for (const [ride, course] of plan) for (const charge of [0.3, 1]) for (const when of ['open', 'ready']) {
      const r = await page.evaluate(([ride, course, charge, when]) => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-ride=${ride}]`).click();
        document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, false);
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        let pressZ = null, locked = false;
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 120, 120, false);
          const soon = cue.classList.contains('bail-soon') && !cue.hidden, open = !cue.hidden && !soon && !cue.classList.contains('bail-locked');
          if (pressZ == null && ((when === 'open' && open) || (when === 'ready' && soon))) {
            pressZ = FF.cart.translation().z; FF.key('Space'); FF.key('Space', 'keyup');
            locked = FF.G.state === 'rolling' && cue.classList.contains('bail-locked');
          }
        }
        const releaseZ = FF.RB.pelvis.translation().z;
        let landZ = null, peakY = FF.RB.pelvis.translation().y;
        for (let i = 0; i < 400 && FF.G.state === 'ragdoll' && landZ == null; i++) {
          FF.advance(1 / 60, 60, false); const p = FF.RB.pelvis.translation(); peakY = Math.max(peakY, p.y);
          if (!FF.Aerial.airborne()) landZ = p.z;
        }
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        if (course === 'plaza' && charge === 1) {
          document.getElementById('replaybtn').click();
          const button = document.getElementById('replay-bail');
          if (button.hidden) throw new Error('Manual bail missing from replay');
          button.click();
          const slider = document.getElementById('replay-time');
          const readAt = t => {
            slider.value = t;
            slider.dispatchEvent(new Event('input'));
            return document.getElementById('replay-impact').textContent;
          };
          const span = Number(slider.max) - Number(slider.min);
          const states = new Set();
          for (let t = Number(slider.min); t <= Number(slider.max); t += 0.05) states.add(readAt(t));
          if (!['Approaching', 'Bail pressed', 'Rider released'].every(label => states.has(label))) {
            throw new Error('Incomplete bail timeline: ' + [...states].join(', '));
          }
          const verdict = document.getElementById('replay-mode').textContent;
          if (!(when === 'open' ? verdict.includes('Perfect timing') : verdict.includes('s early'))) throw new Error(verdict);
          document.getElementById('replay-full').click();
          if (Number(slider.max) <= span || button.getAttribute('aria-pressed') !== 'false') throw new Error('Full replay not restored');
          document.getElementById('replay-back').click();
          // the report's bail tip links straight into the same segment
          const link = document.getElementById('bailreplay');
          if (!link) throw new Error('Report bail tip has no Watch your bail link');
          link.focus();
          link.click();
          if (document.getElementById('replay-bail').getAttribute('aria-pressed') !== 'true' || !document.getElementById('replay-mode').textContent.startsWith('Bail timing')) {
            throw new Error('Watch your bail did not open the bail segment');
          }
          const press = document.getElementById('replay-press'), release = document.getElementById('replay-release');
          press.click();
          if (FF.Replay.playing || document.getElementById('replay-impact').textContent !== 'Bail pressed') throw new Error('Bail press jump did not pause at the press');
          const pressedAt = Number(slider.value);
          release.click();
          if (FF.Replay.playing || document.getElementById('replay-impact').textContent !== 'Rider released' || Number(slider.value) <= pressedAt) {
            throw new Error('Rider release jump did not pause at separation');
          }
          document.getElementById('replay-back').click();
          if (document.activeElement !== link) throw new Error('Replay did not return focus to the bail link');
        }
        return { ride, course, charge, when, lip: FF.course.lip, pressZ, releaseZ, locked, huck: !!FF.run.huck, cause: FF.run.releaseCause, early: !!FF.run.bailTiming?.early, landZ, peakY };
      }, [ride, course, charge, when]);
      rows.push(r);
    }
    console.table(rows.map(r => ({ ...r, pressZ: r.pressZ?.toFixed(1), releaseZ: r.releaseZ.toFixed(2), landZ: r.landZ?.toFixed(1), peakY: r.peakY.toFixed(1) })));
    for (const r of rows) {
      const tag = `${r.ride} ${r.course} ${r.charge} ${r.when}`;
      assert.ok(r.pressZ != null, `${tag}: never saw the ${r.when} cue`);
      assert.ok(r.locked, `${tag}: the bail did not lock in`);
      assert.equal(r.cause, 'bail', `${tag}: released by ${r.cause}`);
      assert.ok(r.releaseZ >= r.lip - 1.0 && r.releaseZ <= r.lip + 0.6, `${tag}: left the cart at z ${r.releaseZ.toFixed(2)}, lip at ${r.lip}`);
      assert.ok(r.pressZ < r.lip - 1.5, `${tag}: pressed at ${r.pressZ.toFixed(1)}, too close to the lip to test the hold`);
      assert.equal(r.huck, r.when === 'open', `${tag}: perfect bail ${r.huck}`);
      if (r.when === 'ready') assert.ok(r.early, `${tag}: an early press was not recorded as early`);
    }
    for (const ride of ['cart', 'wheelchair']) for (const charge of [0.3, 1]) {
      const get = when => rows.find(r => r.ride === ride && r.course === 'carwash' && r.charge === charge && r.when === when);
      assert.ok(get('open').peakY > get('ready').peakY + 0.3, `carwash ${ride} ${charge}: the perfect bail did not fly higher than the early one`);
      assert.ok(get('open').landZ > 8, `carwash ${ride} ${charge}: the perfect bail landed at ${get('open').landZ}`);
    }
    assert.deepEqual(errors, []);
    console.log('bail-at-lip: pass');
  } finally {
    await browser.close();
  }
})();
