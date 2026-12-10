// Acceptance test for the 1.48 outfit look pass. Every hat is remodelled, merged to a few meshes and fitted to each
// rider (the bandage wraps the brow, the halo rings it); any hat hides the classic rider's own backwards cap.
// FF_SHOTS=<dir> saves a close-up of every item on every rider for a person to look at.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const shots = process.env.FF_SHOTS || '';
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(html).pipe(res);
});
let url;

const HATS = ['cap', 'cone', 'dome', 'visor', 'crown', 'bandage', 'halo'];
const RIDERS = ['classic', 'meshy', 'patient'];
const RIDES = ['cart', 'wheelchair', 'wagon', 'chair', 'gurney'];
const BACKS = ['iv', 'wings', 'rocket', 'cape'];
const seed = ({ rider = 'classic', wardrobe } = {}) => ({
  'ff-settings-v1': JSON.stringify({ quality: 'performance', rider, motion: false }),
  'ff-rank-v1': JSON.stringify({ xp: 6000, trail: 'classic' }),
  'ff-drill-v1': JSON.stringify({ days: {}, streak: 0, lastMet: '', patient: true }),
  ...(wardrobe ? { 'ff-wardrobe-v1': JSON.stringify(wardrobe) } : {}),
});

async function open(browser, storage, errors, viewport = { width: 1280, height: 720 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(storage => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, storage);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title' && FF.Outfits, null, { timeout: 180000 });
  return page;
}
const save = (name, data) => { if (shots) fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from(data.split(',')[1], 'base64')); };

// every hat on every rider: visible, merged, fitted, and the classic cap out of the way
async function hats(browser, errors) {
  for (const rider of RIDERS) {
    const page = await open(browser, seed({ rider }), errors);
    await page.waitForFunction(rider => FF.Outfits.rider() === rider, rider, { timeout: 60000 });
    for (const id of HATS) {
      const d = await page.evaluate(async id => {
        FF.Wardrobe.tryOn(id); await FF.Outfits.ready(); FF.Outfits.apply();
        const out = FF.Outfits.debug(); out.fit = FF.Outfits.FIT?.[FF.Outfits.rider()];
        return out;
      }, id);
      const tag = `${rider} ${id}`;
      assert.equal(d.hat?.id, id, tag);
      assert.equal(d.hat.visible, true, `${tag}: visible`);
      assert.ok(d.hat.glb || d.hat.meshes <= 4, `${tag}: ${d.hat.meshes} meshes`);
      assert.equal(d.classicCap, rider === 'classic' ? false : d.classicCap, `${tag}: any hat hides the backwards cap`);
      assert.ok(d.fit && Number.isFinite(d.fit.brow) && Number.isFinite(d.fit.r), `${tag}: the rider has a measured brow`);
      if (id === 'bandage') assert.ok(d.hat.box.min[1] <= d.fit.brow + 0.02, `${tag}: the bandage reaches the brow (${d.hat.box.min[1].toFixed(3)} vs ${d.fit.brow})`);
      if (id === 'halo') {
        const mid = (d.hat.box.min[1] + d.hat.box.max[1]) / 2;
        assert.ok(Math.abs(mid - d.fit.brow) < 0.05, `${tag}: the halo sits at brow height (${mid.toFixed(3)} vs ${d.fit.brow})`);
      }
      save(`hat-${rider}-${id}`, await page.evaluate(() => FF.Outfits.closeUp('hat')));
      // a back item tried on while the hat is still on keeps the cap hidden
      const cap = await page.evaluate(() => { FF.Wardrobe.tryOn('iv'); FF.Outfits.apply(); const c = FF.Outfits.debug().classicCap; FF.Wardrobe.endTryOn(); return c; });
      assert.equal(cap, rider === 'classic' ? false : cap, `${tag}: trying on a back item over a hat keeps the backwards cap hidden`);
    }
    await page.context().close();
  }
  console.log('PASS every hat is merged, fitted to each rider and hides the classic cap');
}

// every back item on every rider and ride: at least 40% of it shows above the ride behind (or under) the rider's
// back, merged to a few meshes
async function backs(browser, errors) {
  for (const rider of RIDERS) {
    const page = await open(browser, seed({ rider }), errors);
    await page.waitForFunction(rider => FF.Outfits.rider() === rider, rider, { timeout: 60000 });
    for (const ride of RIDES) {
      await page.evaluate(ride => { FF.chooseRide(ride, false, true); FF.advance(0.1, 60, false); }, ride);
      for (const id of BACKS) {
        const d = await page.evaluate(async id => {
          FF.Wardrobe.tryOn(id); await FF.Outfits.ready(); FF.Outfits.apply(); FF.scene.updateMatrixWorld(true);
          // the ride's height in a column round the item: the handle, backrest or mattress it is up against, not a
          // push bar or pole at the far corner
          const { THREE } = FF, out = FF.Outfits.debug(), w = out.back.world, v = new THREE.Vector3(), m = new THREE.Matrix4();
          const cx = (w.min[0] + w.max[0]) / 2, cz = (w.min[2] + w.max[2]) / 2;
          let top = -Infinity;
          for (const obj of FF.Vehicles.current.show) if (obj.visible) obj.traverseVisible(node => {
            if (!node.isMesh) return;
            const p = node.geometry.attributes.position, mats = node.isInstancedMesh ? Array.from({ length: node.count }, (_, i) => { node.getMatrixAt(i, m); return m.clone(); }) : [new THREE.Matrix4()];
            for (const im of mats) for (let i = 0; i < p.count; i++) {
              v.fromBufferAttribute(p, i).applyMatrix4(im).applyMatrix4(node.matrixWorld);
              if (Math.hypot(v.x - cx, v.z - cz) < 0.25 && v.y > top) top = v.y;
            }
          });
          // and rays straight down over the item's footprint, for broad flat parts with no vertex near it (a mattress)
          const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), meshes = [];
          for (const obj of FF.Vehicles.current.show) if (obj.visible) obj.traverseVisible(node => { if (node.isMesh) meshes.push(node); });
          for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
            const x = w.min[0] + (w.max[0] - w.min[0]) * i / 6, z = w.min[2] + (w.max[2] - w.min[2]) * j / 6;
            if (Math.hypot(x - cx, z - cz) > 0.25) continue;
            ray.set(new THREE.Vector3(x, w.max[1] + 5, z), down);
            const hit = ray.intersectObjects(meshes, false)[0];
            if (hit && hit.point.y > top) top = hit.point.y;
          }
          out.ride = { top };
          return out;
        }, id);
        const tag = `${rider} ${ride} ${id}`, b = d.back.world;
        assert.equal(d.back?.id, id, tag);
        assert.equal(d.back.visible, true, `${tag}: visible`);
        assert.ok(d.back.meshes <= 4 || d.back.glb, `${tag}: ${d.back.meshes} meshes`);
        const above = (b.max[1] - Math.max(b.min[1], d.ride.top)) / (b.max[1] - b.min[1]);
        assert.ok(above >= 0.4, `${tag}: only ${(above * 100) | 0}% shows above the ride`);
        if (shots) {
          save(`back-${rider}-${ride}-${id}`, await page.evaluate(() => FF.Outfits.closeUp('back')));
          save(`chase-${rider}-${ride}-${id}`, await page.evaluate(() => {
            const { THREE, RV, camera, composer, renderer } = FF, chest = RV.chest.g;
            chest.updateWorldMatrix(true, false);
            const at = chest.getWorldPosition(new THREE.Vector3()), q = chest.getWorldQuaternion(new THREE.Quaternion());
            const back = new THREE.Vector3(0, 0, -1).applyQuaternion(q); back.y = 0; back.normalize();
            const saved = { p: camera.position.clone(), q: camera.quaternion.clone() };
            camera.position.copy(at).addScaledVector(back, 3).add(new THREE.Vector3(0, 1.3, 0)); camera.lookAt(at);
            composer.render(0);
            const url = renderer.domElement.toDataURL('image/png');
            camera.position.copy(saved.p); camera.quaternion.copy(saved.q);
            return url;
          }));
        }
      }
      await page.evaluate(() => FF.Wardrobe.endTryOn());
    }
    await page.context().close();
  }
  console.log('PASS every back item shows above every ride on every rider');
}

// the cape ripples with speed (and not at rest, nor in x-ray); the wings stay still on the ground and flap in the air
async function motion(browser, errors) {
  const page = await open(browser, seed({ wardrobe: { owned: ['cape', 'wings'], equipped: { back: 'cape' } } }), errors);
  const out = await page.evaluate(() => {
    FF.manualFrames = true;
    const m = () => FF.Outfits.debug().motion;
    FF.advance(1, 60, false);
    const rest = m().cape;
    document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.1, 60, false);
    document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    FF.advance(1, 60, false);
    const v = FF.cart.linvel(), rolling = { state: FF.G.state, speed: Math.hypot(v.x, v.z), cape: m().cape };
    // x-ray freezes the cloth: nothing is worked out for a hidden item
    // (the game sets x-ray from its own timer every frame: keep the timer running)
    const hold = n => { for (let i = 0; i < n; i++) { FF.G.xrayT = 1; FF.advance(1 / 60, 60, false); } };
    hold(20); const on = FF.G.xrayOn, before = m().cape; hold(10); const xray = m().cape; FF.G.xrayT = 0;
    return { rest, rolling, on, before, xray };
  });
  console.log('cape', JSON.stringify(out));
  assert.ok(out.rest < 0.002, `the cape moves at rest (${out.rest})`);
  assert.equal(out.rolling.state, 'rolling');
  assert.ok(out.rolling.cape > 0.01, `the cape does not ripple at ${out.rolling.speed.toFixed(1)} m/s (${out.rolling.cape})`);
  assert.equal(out.on, true, 'x-ray never came on');
  assert.equal(out.xray, out.before, 'the cape moved while hidden in x-ray');

  const page2 = await open(browser, seed({ wardrobe: { owned: ['cape', 'wings'], equipped: { back: 'wings' } } }), errors);
  const wings = await page2.evaluate(() => {
    FF.manualFrames = true;
    const w = () => FF.Outfits.debug().motion.wings;
    document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.1, 60, false);
    document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    let ground = 0;
    for (let i = 0; i < 40; i++) { FF.advance(1 / 60, 60, false); ground = Math.max(ground, Math.abs(w())); }
    const state = FF.G.state;
    FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup');   // bail
    let air = false;
    for (let i = 0; i < 600 && !air; i++) { FF.advance(1 / 60, 60, false); air = FF.Aerial.read().airborne; }
    const seen = [];
    for (let i = 0; i < 30 && FF.Aerial.read().airborne; i++) { FF.advance(1 / 60, 60, false); seen.push(w()); }
    return { state, ground, air, frames: seen.length, range: seen.length ? Math.max(...seen) - Math.min(...seen) : 0 };
  });
  console.log('wings', JSON.stringify(wings));
  assert.equal(wings.state, 'rolling');
  assert.ok(wings.ground < 0.02, `the wings flap on the ground (${wings.ground})`);
  assert.ok(wings.air && wings.frames >= 20, `the rider was never in the air long enough (${wings.frames} frames)`);
  assert.ok(wings.range > 0.15, `the wings barely flap in the air (${wings.range})`);
  await page.context().close(); await page2.context().close();
  console.log('PASS the cape ripples and the wings flap');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    await hats(browser, errors);
    await backs(browser, errors);
    await motion(browser, errors);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('outfit-look: PASS');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
