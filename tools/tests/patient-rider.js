// Acceptance test for 1.22: The Patient, a second Meshy rider, unlocked by meeting a Daily Drill target.
// - On a fresh save the Settings option is disabled and says how to unlock it.
// - With the unlock saved, picking The Patient swaps the visible skin: the Patient model shows, Shaggy hides,
//   and the classic proxy stays hidden. The skin follows the ragdoll through a crash.
// - Picking Shaggy again swaps back, and Classic hides both.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const open = async (browser, drill) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.addInitScript(d => {
    localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'meshy', motion: false }));
    if (d) localStorage.setItem('ff-drill-v1', JSON.stringify(d));
  }, drill);
  const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
  url.search = '?nointro&balanceSeed=patient';
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.FF && FF.MeshyRider.skin === 'meshy', null, { timeout: 120000 });
  assert.ok(await page.evaluate(() => {
    const gl = FF.renderer.getContext();
    return gl instanceof WebGL2RenderingContext && !gl.isContextLost() && FF.renderer.info.programs.length > 0;
  }), 'Expected a live WebGL 2 renderer');
  return { page, errors };
};
const skins = page => page.evaluate(() => {
  const seen = {};
  FF.scene.traverse(o => { if (o.name === 'Shaggy rider' || o.name === 'Patient rider') seen[o.name] = o.visible; });
  return { seen, skin: FF.MeshyRider.skin, active: FF.MeshyRider.active, option: document.querySelector('#rider-style [value=patient]').disabled, label: document.querySelector('#rider-style [value=patient]').textContent };
});
const pick = (page, value) => page.evaluate(v => { const s = document.getElementById('rider-style'); s.value = v; s.dispatchEvent(new Event('input')); }, value);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    // fresh save: locked
    const fresh = await open(browser, null);
    const locked = await skins(fresh.page);
    console.log('locked', JSON.stringify(locked));
    assert.equal(locked.option, true, 'The Patient is pickable on a fresh save');
    assert.match(locked.label, /Daily Drill/);
    assert.deepEqual(fresh.errors, []);
    await fresh.page.close();

    // unlocked
    const { page, errors } = await open(browser, { streak: 1, lastMet: '2026-01-01', patient: true, days: {} });
    assert.equal((await skins(page)).option, false, 'The Patient is still locked after the unlock');
    await pick(page, 'patient');
    await page.waitForFunction(() => FF.MeshyRider.skin === 'patient', null, { timeout: 60000 });
    const on = await skins(page);
    console.log('patient', JSON.stringify(on));
    assert.deepEqual(on.seen, { 'Shaggy rider': false, 'Patient rider': true });
    assert.equal(on.active, true);
    // the skin follows the ragdoll: after a crash its hips sit by the pelvis body
    const follow = await page.evaluate(() => {
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.6; FF.key('Space', 'keyup');
      for (let i = 0; i < 600 && FF.G.state !== 'report'; i++) FF.advance(1 / 60, 60, false);
      let hips = null;
      FF.scene.traverse(o => { if (o.isBone && o.name === 'Hips' && o.parent && (() => { let p = o; while (p.parent && p.parent !== FF.scene) p = p.parent; return p.name === 'Patient rider'; })()) hips = o; });
      const h = hips.getWorldPosition(new FF.THREE.Vector3()), p = FF.RB.pelvis.translation();
      return Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z);
    });
    console.log('hips gap', follow.toFixed(3));
    assert.ok(follow < 0.25, `the Patient's hips are ${follow.toFixed(2)} m from the pelvis`);
    await pick(page, 'meshy');
    await page.waitForFunction(() => FF.MeshyRider.skin === 'meshy', null, { timeout: 60000 });
    const back = await skins(page);
    assert.deepEqual(back.seen, { 'Shaggy rider': true, 'Patient rider': false });
    await pick(page, 'classic');
    await page.waitForTimeout(200);
    const classic = await skins(page);
    assert.equal(classic.active, false);
    assert.equal(classic.seen['Shaggy rider'], false);
    assert.equal(classic.seen['Patient rider'], false);
    assert.deepEqual(errors, []);
    console.log('PASS patient-rider');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
