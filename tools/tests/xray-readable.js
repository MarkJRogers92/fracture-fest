// Acceptance test for the readable x-ray. On three courses, at the first x-ray break of a perfect-bail run:
// - the frame is a dark navy film (most pixels blue-dominant and dim), with the broken bone painted red
//   (a cluster of strongly red pixels) while the rest of the skeleton stays white;
// - the break's comic label follows the broken part (it stays within 0.6 m of it as it moves);
// - the surface keeps a crack mark at the impact, still there after the x-ray ends, and gone on retry.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const COURSES = (process.env.FF_COURSES || 'plaza,loading-dock,skatepark').split(',');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic', motion: false }));
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => raf(t => window.__freeze ? window.requestAnimationFrame(cb) : cb(t));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=xray';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    for (const course of COURSES) {
      const r = await page.evaluate(course => {
        window.__freeze = true;
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click();
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.8; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) { FF.advance(1 / 60, 60, false); if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); break; } }
        // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
        for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
        for (let i = 0; i < 1500 && !FF.G.xrayOn && FF.G.state === 'ragdoll'; i++) FF.advance(1 / 120, 120, false);
        if (!FF.G.xrayOn) return { xray: false };
        const scarsAtBreak = FF.Scars.count;
        const label = FF.texts.find(t => t.life > 0 && t.follow);
        // The pool can reuse this sprite for a different impact after the break ends.
        const part = label?.follow ?? null;
        let maxGap = 0, samples = 0;
        for (let i = 0; i < 12; i++) {
          FF.advance(1 / 60, 60, false);
          if (!part || label.life <= 0 || label.follow !== part) throw Error(course + ': break label lost its part during tracking');
          // Near the edge the word is deliberately pulled back on screen.
          const b = FF.RB[part].translation();
          if (Math.abs(new FF.THREE.Vector3().copy(b).project(FF.camera).x) < 0.8) {
            samples++;
            maxGap = Math.max(maxGap, Math.hypot(label.s.position.x - b.x, label.s.position.y - b.y, label.s.position.z - b.z));
          }
        }
        FF.advance(1 / 60, 60, true);
        const src = FF.renderer.domElement, c = document.createElement('canvas'); c.width = 240; c.height = 135;
        const g = c.getContext('2d'); g.drawImage(src, 0, 0, c.width, c.height);
        const px = g.getImageData(0, 0, c.width, c.height).data;
        let navy = 0, red = 0, white = 0, n = 0;
        for (let i = 0; i < px.length; i += 4) {
          const [R, G, B] = [px[i], px[i + 1], px[i + 2]]; n++;
          if (R > 150 && R > G * 2.2 && R > B * 2.2) red++;
          else if (R > 190 && G > 190 && B > 190) white++;
          else if (B >= R && R + G + B < 330) navy++;
        }
        const xrayAmount = FF.G.xray;
        for (let i = 0; i < 400 && FF.G.xrayOn; i++) FF.advance(1 / 60, 60, false);
        FF.advance(0.5, 60, false);
        return { xray: true, xrayAmount: +xrayAmount.toFixed(2), part, samples, maxGap: +maxGap.toFixed(2), scarsAtBreak, scarsAfter: FF.Scars.count, navy: +(navy / n).toFixed(2), red, white };
      }, course);
      rows.push({ course, ...r });
      assert.ok(r.xray, `${course}: an x-ray break happened`);
      assert.ok(r.part, `${course}: the break label follows a part`);
      assert.ok(r.samples > 0, `${course}: measured the label while the bone was on screen`);
      assert.ok(r.maxGap < 0.6, `${course}: label stays on the bone (gap ${r.maxGap} m)`);
      assert.ok(r.scarsAtBreak >= 1 && r.scarsAfter >= 1, `${course}: a crack mark is left at the impact`);
      assert.ok(r.navy > 0.55, `${course}: background is a navy film (${r.navy})`);
      assert.ok(r.red >= 6, `${course}: the broken bone shows red (${r.red} px)`);
      assert.ok(r.white >= 20, `${course}: the rest of the skeleton is white (${r.white} px)`);
    }
    const cleared = await page.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' })); FF.key('KeyR'); FF.advance(0.2, 60, false); return FF.Scars.count; });
    assert.equal(cleared, 0, 'retry clears the crack marks');
    assert.deepEqual(errors, []);
  } finally {
    for (const r of rows) console.log(JSON.stringify(r));
    await browser.close();
  }
  console.log('xray-readable: ok');
})().catch(error => { console.error(error); process.exit(1); });
