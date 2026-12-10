// Acceptance test for 1.43: no wall or vehicle fills the crash camera's frame from close in.
// On the Skyline Parkade the screenshot tour's frontflip lands the rider just in front of the shuttle bus. The line to
// the rider stays clear, but the chase camera settled a hand's width off the bus's face, looking along it, so the bus
// filled the left 43% of the screen; other tumbles put the lens against the bus's side or inside a parked car.
// Through the grounded tumble, cast a grid of rays through the camera's own frame and count the share that meets a
// collider in the near half of the shot (the floor does not count). The run follows the tour's steps.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

function crash() {
  const click = selector => document.querySelector(selector).click();
  click('[data-mode=arcade]'); click('[data-ride=cart]'); click('[data-course="garage"]'); FF.advance(0.05, 60, true);
  click('#startbtn'); FF.advance(0.6, 60, true);
  FF.key('Space'); FF.advance(0.5, 60, true); FF.G.charge = 0.8; FF.key('Space', 'keyup'); FF.advance(0.6, 60, true);
  const cue = document.getElementById('huckCue');
  for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
    FF.advance(1 / 120, 120, false);
    const soon = cue.classList.contains('bail-soon') && !cue.hidden;
    if (!cue.hidden && !soon && !cue.classList.contains('bail-locked')) { FF.advance(0.001, 60, true); break; }
  }
  FF.key('Space'); FF.advance(1 / 60, 60, true);
  // hold up for a frontflip, as the screenshot tour does
  FF.key('ArrowUp'); for (let i = 0; i < 60; i++) FF.advance(1 / 60, 60, false); FF.advance(1 / 60, 60, true);
  for (let i = 0; i < 300 && FF.Aerial.airborne(); i++) FF.advance(1 / 60, 60, false);
  FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup');

  const T = FF.THREE, riderAndCart = new Set([...Object.values(FF.RB).map(b => b.handle), FF.cart.handle]);
  const through = new T.Vector3(), chest = new T.Vector3();
  // the share of a 16 x 9 grid of rays through the frame that meets a wall, vehicle or prop nearer than half the
  // distance to the rider; a lens inside a collider meets it at once
  function crowded() {
    const c = FF.camera.position, ch = FF.RB.chest.translation();
    const near = chest.set(ch.x, ch.y, ch.z).distanceTo(c) / 2;
    let count = 0;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) {
      through.set((i + 0.5) / 8 - 1, (j + 0.5) / 4.5 - 1, 0.5).unproject(FF.camera).sub(c).normalize();
      const hit = FF.world.castRayAndGetNormal({ origin: { x: c.x, y: c.y, z: c.z }, dir: { x: through.x, y: through.y, z: through.z } }, near, true,
        undefined, undefined, undefined, undefined, collider => !riderAndCart.has(collider.parent()?.handle));
      if (hit && ((hit.timeOfImpact ?? hit.toi) < 0.01 || hit.normal.y < 0.7)) count++;
    }
    return count / 144;
  }
  let samples = 0, crowdedFrames = 0, worst = 0, chestOff = 0;
  for (let frame = 0; frame < 360 && FF.G.state === 'ragdoll'; frame++) {
    FF.advance(1 / 60, 60, frame % 6 === 0);
    if (frame % 6 || FF.Aerial.airborne() || FF.G.cut?.t > 0) continue;
    const share = crowded();
    samples++; worst = Math.max(worst, share);
    if (share > 0.2) crowdedFrames++;
    const ch = FF.RB.chest.translation(), p = new T.Vector3(ch.x, ch.y, ch.z).project(FF.camera);
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) chestOff++;
  }
  const c = FF.camera.position;
  return { samples, crowdedFrames, worst: +worst.toFixed(2), chestOff, cam: [c.x, c.y, c.z].map(v => +v.toFixed(2)) };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'meshy', motion: false }));
      localStorage.setItem('ff-rank-v1', JSON.stringify({ xp: 980, trail: 'ember' }));
    });
    const url = pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=tour';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => Boolean(window.FF), null, { timeout: 180000 });
    await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; FF.advance(0.5, 60, true); });
    const result = await page.evaluate(crash);
    console.log(result);
    assert.ok(result.samples >= 20, 'the crash must exercise a grounded tumble');
    assert.equal(result.crowdedFrames, 0, `a near wall or vehicle filled over a fifth of the crash camera's frame in ${result.crowdedFrames} of ${result.samples} samples (worst ${Math.round(result.worst * 100)}%)`);
    assert.ok(result.chestOff <= 1, 'the rider left the frame');
    assert.deepEqual(errors, []);
    console.log('parkade-bus-camera: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
