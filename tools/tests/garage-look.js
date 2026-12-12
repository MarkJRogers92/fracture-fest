// The Express kicker is the road here. A coplanar second top shimmers on the
// approach. Check the built triangle meshes and run the taxi past the landing.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic' })));
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'))).href + '?nointro&balanceSeed=taxi');
    await page.waitForFunction(() => !!window.FF, null, { timeout: 180000 });
    const stats = await page.evaluate(() => {
      FF.manualFrames = true;
      document.querySelector('[data-course=garage]').click();
      document.getElementById('startbtn').click();
      FF.advance(.35, 60, true);
      const T = FF.THREE, meshes = FF.courseGroup.children.filter(m => m.userData.static);
      const signs = meshes.filter(m => m.material.map?.image?.dataset?.parkade === 'signs');
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1.21);
      let worst = 0, overlap = 0;
      for (const x of [-1.76, .21, 1.65]) for (const z of [-8.36, -7.71, -6.83, -6.06]) {
        ray.ray.origin.set(x, 6, z);
        const hits = ray.intersectObjects(meshes, false);
        if (hits.length !== 1 || !signs.includes(hits[0].object)) overlap++;
        else worst = Math.max(worst, Math.abs(hits[0].point.y - FF.course.groundAt(x, z)));
      }
      const people = FF.courseGroup.userData.crowd?.people || [];
      const inBounds = people.length > 0 && people.every(s => Math.abs(s.x) > 17.5 && Math.abs(s.x) < 20.5 && s.y < .1);
      let taxi;
      FF.world.forEachRigidBody(b => {
        if (b.isKinematic() && b.translation().x < -15 && b.translation().z > 20) taxi = b;
      });
      FF.key('Space'); FF.advance(.4, 60, false); FF.G.charge = .88; FF.key('Space', 'keyup');
      const t0 = FF.G.simT;
      for (let i = 0; i < 900 && FF.G.simT - t0 < 3; i++) FF.advance(1 / 60, 60, false);
      const p = taxi?.translation();
      return { draws: signs.length, inset: signs.every(m => m.geometry.attributes.uv.array.every(v => v > 0 && v < 1)),
        overlap, worst, inBounds, taxi: p && [p.x,p.z] };
    });
    console.log(stats);
    assert.ok(stats.inBounds, 'spectators stand on the ground outside the stalls and inside the wall');
    assert.equal(stats.draws, 1, 'all signs share a draw');
    assert.ok(stats.inset, 'UVs stay inside the artwork');
    assert.equal(stats.overlap, 0, 'one continuous painted kicker');
    assert.ok(stats.worst < .001, 'the surface follows the curved launch profile to 1 mm');
    assert.ok(stats.taxi && Math.hypot(stats.taxi[0], stats.taxi[1] - 23.6) < .25, 'taxi reaches the landing at 3 s');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
