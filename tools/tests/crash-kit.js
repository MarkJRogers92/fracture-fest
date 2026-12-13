// One real collision exercises the game hooks and history. Direct calls below
// isolate thresholds and settings from the randomness of landing a ragdoll.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 820, height: 480 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'meshy', motion: false })));
    const file = process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html');
    await page.goto(pathToFileURL(path.resolve(file)).href + '?nointro&balanceSeed=crash', { timeout: 180000 });
    await page.waitForFunction(() => window.FF && (FF.manualFrames = true), null, { timeout: 180000 });
    await page.evaluate(() => FF.MeshyRider.use('meshy'));
    const results = await page.evaluate(async () => {
      const { CrashKit: kit, Replay, THREE, G, scene } = FF;
      const click = id => document.getElementById(id).click();
      const step = s => FF.advance(s, 60, false);
      const gear = ['lost-footL', 'lost-footR', 'lost-caster'].map(k => scene.getObjectByName(k));
      const wheels = FF.Vehicles.current.show.filter(m => m.isInstancedMesh);
      const status = () => {
        let wear = 0;
        scene.traverseVisible(m => { if (m.isSkinnedMesh && m.geometry.attributes.wear) {
          const color = m.geometry.attributes.wear.array;
          for (let i = 3; i < color.length; i += 4) wear += color[i];
        } });
        return { gear: gear.map(m => m.visible), wheels: wheels.map(m => m.count), wear };
      };
      const input = (id, setting, value) => {
        const box = document.getElementById(id);
        box[setting] = value;
        box.dispatchEvent(new Event('input'));
      };
      click('startbtn'); step(0.3);
      const aim = status();
      FF.key('Space'); step(1 / 60); G.charge = 1; FF.key('Space', 'keyup'); step(0.3);
      const t = FF.Destruction.info().targets.find(t => t.kind === 'bench');
      FF.cart.setTranslation({ x: t.x, y: Math.max(0.01, t.y - 0.52), z: t.z - 1.6 }, true);
      FF.cart.setLinvel({ x: 0, y: 0, z: 17 }, true);
      for (let i = 0; i < 80 && G.state !== 'report'; i++) step(0.5);
      const report = status();
      const saved = kit.events;
      click('replaybtn'); Replay.seek(0);
      const before = status();
      Replay.seek(Replay.span[1]);
      const end = status();
      Replay.seek(0); Replay.close();
      const closed = status();
      click('againbtn'); step(0.3);
      const reset = status();
      const hit = (speed = 13) => {
        const d = new THREE.Vector3(0, -1, 0);
        kit.impact('shinL', speed, {}, FF.RV.shinL.g.position, d, 4);
        kit.clang(speed); kit.draw();
        return status();
      };
      const gentle = hit(2), hard = hit();
      for (let i = 0; i < 50; i++) hit();
      const count = kit.events.length;
      const log = kit.events, time = G.simT;
      const positions = () => gear.filter(m => m.visible).map(m => m.position.toArray());
      kit.draw(time + 0.42, log);
      const mid = positions();
      FF.advance(0, 60, true); // exercise the skinned paint shader and the loose meshes
      const jumps = FF.Crowd.people.some(s => s.foot.position.y > s.y + 0.06);
      kit.draw(time - 0.1, log); kit.draw(time + 0.42, log);
      const repeat = positions();
      kit.reset();
      input('impact-detail', 'value', 'standard'); const standard = hit(); kit.reset();
      input('impact-detail', 'value', 'graphic'); input('motion', 'checked', true); const still = hit(); kit.reset();
      input('motion', 'checked', false);
      await FF.MeshyRider.use('patient'); const patient = hit(); kit.reset();
      FF.setRiderStyle('classic'); hit();
      const sole = FF.RV.footL.flesh[2];
      const bare = !sole.visible;
      kit.reset();
      return { aim, report, before, end, closed, reset, gentle, hard, count, mid, repeat, jumps,
        standard, still, patient, bare, restored: sole.visible, saved: saved.map(e => e.kind) };
    });
    const r = results;
    assert.ok(r.saved.includes('shoe') && r.saved.includes('scuff'), 'a real crash should mark clothing and release a shoe');
    assert.ok(r.report.gear.some(Boolean) && r.report.wear > 0);
    for (const state of [r.reset, r.before, r.gentle]) assert.deepEqual(state, r.aim);
    for (const state of [r.end, r.closed]) assert.deepEqual(state, r.report);
    assert.deepEqual(r.hard.gear, [true, false, true]);
    assert.deepEqual(r.hard.wheels, [4, 3, 3, 4], 'tire and hub detached, mounts and axles stay put');
    assert.equal(r.count, 3, 'one garment, one sneaker, one wheel');
    assert.deepEqual(r.mid, r.repeat);
    assert.ok(r.mid.flat().every(Number.isFinite) && r.jumps);
    for (const state of [r.standard, r.still]) assert.deepEqual(state.gear, [false, false, false]);
    assert.ok(r.patient.wear > 0 && r.bare && r.restored);
    assert.deepEqual(errors, []);
    console.log('crash-kit: PASS. Clothing, shoes, wheel, crowd, rewind, retry and motion settings.', r.saved);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
