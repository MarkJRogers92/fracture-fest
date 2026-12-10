// Sample the camera actually used to draw the rider. Include drawn walls without colliders.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

function playCourse(course) {
  const click = selector => document.querySelector(selector).click();
  if (FF.G.state === 'report') click('#coursesbtn');
  click('[data-ride="' + (course === 'ramp' ? 'wheelchair' : 'cart') + '"]');
  click('[data-course="' + course + '"]');
  click('#startbtn');
  FF.advance(0.35, 60, false);
  const group = FF.scene.children.find(child => child.visible && child.name === course);
  if (!group || FF.course.id !== course) throw new Error('Missing active course ' + course);

  // Compare the shadowed road and cart in the same frame, independent of sky or HUD brightness.
  function foregroundLuma(mood) {
    FF.Lighting.setMode(mood);
    FF.composer.render(1 / 60);
    const sample = document.createElement('canvas');
    sample.width = 144; sample.height = 90;
    const ctx = sample.getContext('2d');
    ctx.drawImage(FF.renderer.domElement, 0, 0, sample.width, sample.height);
    const pixels = ctx.getImageData(18, 51, 102, 28).data;
    const values = [];
    for (let i = 0; i < pixels.length; i += 4) values.push(0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]);
    values.sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  }
  let duskRatio = null;
  if (course === 'garage') {
    const dusk = foregroundLuma('dusk'), day = foregroundLuma('day');
    duskRatio = dusk / day;
    FF.Lighting.setMode('dusk');
  }

  const riderAndCart = new Set(Object.values(FF.RB).map(body => body.handle));
  riderAndCart.add(FF.cart.handle);
  const ray = new FF.THREE.Raycaster(), chest = new FF.THREE.Vector3(), direction = new FF.THREE.Vector3();
  ray.camera = FF.camera;
  function visibleSurface(hit) {
    for (let node = hit.object; node; node = node.parent) if (!node.visible) return false;
    const material = hit.object.material;
    return hit.object.isMesh && material.depthWrite !== false && !(material.transparent && material.opacity < 0.6);
  }
  FF.key('Space');
  FF.advance(0.05, 60, false);
  FF.G.charge = 0.87;
  FF.key('Space', 'keyup');
  const cue = document.getElementById('huckCue');
  let bailed = false, samples = 0, blocked = 0, streak = 0, longest = 0, offscreen = 0, sideViews = 0, nearest = Infinity;
  for (let frame = 0; frame < 2300 && FF.G.state !== 'report'; frame++) {
    FF.advance(1 / 60, 60, false);
    if (!bailed && FF.G.state === 'rolling' && !cue.hidden && !cue.classList.contains('bail-soon')) {
      FF.key('Space'); FF.key('Space', 'keyup'); bailed = true;
    }
    if (FF.G.state !== 'ragdoll' || FF.G.cut?.t > 0 || frame % 6) continue;
    group.updateWorldMatrix(true, true);
    FF.camera.updateMatrixWorld();
    chest.copy(FF.RB.chest.translation());
    direction.copy(chest).sub(FF.camera.position);
    const distance = direction.length();
    nearest = Math.min(nearest, distance);
    if (FF.G.chaseSide) sideViews++;
    direction.normalize();
    ray.set(FF.camera.position, direction);
    ray.far = distance - 0.14;
    const physicalHit = FF.world.castRay({ origin: FF.camera.position, dir: direction }, ray.far, true,
      // the camera deliberately looks through car wash brushes and gantry beams, which fade out of the way
      // instead; whether they still hide the rider is judged from what is drawn (visibleSurface)
      undefined, undefined, undefined, undefined, collider => !riderAndCart.has(collider.parent()?.handle) && !FF.surfOf?.(collider.handle)?.cameraPass);
    if (physicalHit || ray.intersectObject(group, true).some(visibleSurface)) {
      blocked++; streak++; longest = Math.max(longest, streak);
    } else streak = 0;
    chest.project(FF.camera);
    if (Math.abs(chest.x) > 1 || Math.abs(chest.y) > 1 || Math.abs(chest.z) > 1) offscreen++;
    samples++;
  }
  return { course, samples, blocked, longest, offscreen, sideViews, nearest, duskRatio, finished: FF.G.state === 'report' && bailed };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 720, height: 450 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol !== 'file:') return;
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', tod: 'dusk' }));
      const raf = requestAnimationFrame;
      window.requestAnimationFrame = fn => raf(t => window.holdSimulation ? requestAnimationFrame(fn) : fn(t));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=tumble-qa';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => Boolean(window.FF), null, { timeout: 120000 });
    await page.evaluate(() => { window.holdSimulation = true; });
    let usedSideView = false;
    for (const course of ['garage', 'ramp', 'carwash']) {
      const result = await page.evaluate(playCourse, course);
      console.log(result);
      usedSideView ||= result.sideViews > 0;
      assert.ok(result.nearest > 1.4, course + ' puts the chase lens inside the rider');
      assert.ok(result.finished && result.samples >= 20, course + ' must exercise a complete tumble');
      assert.ok(result.longest <= 3, course + ' hides the chest for over 300 ms');
      assert.ok(result.offscreen <= 1, course + ' loses the chest off screen');
      if (result.duskRatio !== null) {
        assert.ok(result.duskRatio > 0.52 && result.duskRatio < 0.9, 'dusk foreground should stay readable and darker than midday');
      }
    }
    assert.ok(usedSideView, 'an obstructed course must exercise the shoulder view');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
