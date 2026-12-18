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
const RIDERS = ['classic', 'meshy', 'patient', ...Object.keys(require('../../src/tripo-riders.json'))];
// Split slow software rendering across workers while retaining every rider and item.
const part = process.env.FF_OUTFIT_GROUP || 'all';
assert.ok(['all','motion','0','1','2'].includes(part));
const group = RIDERS.filter((_,i)=>part==='all'||i%3===Number(part));
const RIDES = ['cart', 'wheelchair', 'wagon', 'chair', 'gurney', 'scooter'];
const BACKS = ['iv', 'wings', 'rocket', 'cape'];
const seed = ({ rider = 'classic', wardrobe } = {}) => ({
  'ff-settings-v1': JSON.stringify({ quality: 'performance', rider, motion: false }),
  'ff-rank-v1': JSON.stringify({ xp: 6000, trail: 'classic' }),
  'ff-drill-v1': JSON.stringify({ days: {}, streak: 0, lastMet: '', patient: true }),
  ...(wardrobe ? { 'ff-wardrobe-v1': JSON.stringify(wardrobe) } : {}),
});

async function open(browser, storage, errors, viewport = { width: 1280, height: 720 }, query = '') {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(storage => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, storage);
  await page.goto(url + query, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title' && FF.Outfits, null, { timeout: 180000 });
  return page;
}
const save = (name, data) => { if (shots) fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from(data.split(',')[1], 'base64')); };

// every hat on every rider: visible, merged, fitted, and the classic cap out of the way
async function hats(browser, errors) {
  for (const rider of group) {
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
  for (const rider of group) {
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

// a bone-breaking crash knocks the hat off: it flies, lands and lies there, the replay shows it leave, and the next
// attempt puts it back on
async function hatFlies(browser, errors) {
  const page = await open(browser, seed({ wardrobe: { owned: ['cone', 'dome'], equipped: { hat: 'cone' } } }), errors, undefined, '?nointro&balanceSeed=hat-flies');
  const flyer = () => {
    const f = FF.Outfits.flyer, p = new FF.THREE.Vector3(), s = new FF.THREE.Vector3();
    f.updateWorldMatrix(true, true); f.getWorldPosition(p); f.getWorldScale(s);
    return { hatOff: FF.Outfits.hatOff(), hat: FF.Outfits.debug().hat.visible, visible: f.visible, at: p.toArray(), scale: s.x, ground: FF.course.groundAt(p.x, p.z) };
  };
  await page.evaluate(`window.flyer = ${flyer}`);
  const live = await page.evaluate(() => {
    FF.manualFrames = true;
    document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.1, 60, false);
    const before = FF.Outfits.hatOff();
    document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    let offAt = null, brokeAt = null;
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) {
      FF.advance(1 / 60, 60, false);
      if (offAt === null && FF.Outfits.hatOff()) offAt = i;
      if (brokeAt === null && FF.run.injuries.some(x => x.tier >= 3)) brokeAt = i;
    }
    const state = FF.G.state;
    FF.advance(2, 60, false);
    return { before, offAt, brokeAt, state, ...flyer() };
  });
  console.log('hat', JSON.stringify(live));
  assert.equal(live.before, false);
  assert.ok(live.brokeAt !== null, 'the run broke no bone: pick another seed');
  assert.equal(live.offAt, live.brokeAt, 'the hat comes off on the bone-breaking hit');
  assert.equal(live.state, 'settle');
  assert.equal(live.hatOff, true); assert.equal(live.hat, false); assert.equal(live.visible, true);
  assert.ok(live.at[1] >= live.ground - 0.01 && live.at[1] < live.ground + 0.5, `the hat does not lie on the ground (${live.at[1].toFixed(2)} over ${live.ground.toFixed(2)})`);
  // still where it fell a second later: it has come to rest
  const still = await page.evaluate(() => { FF.advance(1, 60, false); return flyer().at; });
  assert.ok(Math.hypot(...still.map((v, i) => v - live.at[i])) < 0.001, 'the hat is still moving on the ground');

  const replay = await page.evaluate(() => {
    if (FF.G.state !== 'report') { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); }
    document.getElementById('replaybtn').click();
    const [low, high] = FF.Replay.span;
    FF.Replay.seek(low + 0.1); const start = flyer();
    FF.Replay.seek(high); const end = flyer();
    FF.Replay.close(); const after = flyer();
    return { active: FF.Replay.active, start, end, after };
  });
  console.log('replay', JSON.stringify({ start: replay.start.hatOff, end: replay.end.at, after: replay.after.at }));
  assert.equal(replay.start.hatOff, false, 'the replay starts with the hat on'); assert.equal(replay.start.hat, true); assert.equal(replay.start.visible, false);
  assert.equal(replay.end.hatOff, true, 'the replay ends with the hat off'); assert.equal(replay.end.visible, true);
  assert.ok(Math.hypot(...replay.end.at.map((v, i) => v - live.at[i])) < 0.05, 'the replay hat lands where the live one did');
  assert.equal(replay.active, false);
  assert.equal(replay.after.hatOff, true); assert.equal(replay.after.visible, true); assert.equal(replay.after.hat, false);
  assert.ok(Math.hypot(...replay.after.at.map((v, i) => v - live.at[i])) < 0.001, 'closing the replay leaves the hat where it fell');

  const looks = await page.evaluate(() => {
    FF.Wardrobe.tryOn('dome'); FF.advance(1 / 60, 60, false);
    const d = FF.Outfits.debug(), trying = { hat: d.hat.id, shown: d.hat.visible, flyer: FF.Outfits.flyer.visible };
    FF.Wardrobe.endTryOn(); FF.advance(1 / 60, 60, false);
    const back = flyer();
    // (on the report the game leaves x-ray alone, so it is switched on directly)
    FF.setXray(true); const xray = { on: FF.G.xrayOn, flyer: FF.Outfits.flyer.visible }; FF.setXray(false);
    return { trying, back, xray };
  });
  assert.deepEqual(looks.trying, { hat: 'dome', shown: true, flyer: false }, 'trying the dome on shows it, and hides the fallen cone');
  assert.equal(looks.back.hatOff, true); assert.equal(looks.back.visible, true);
  assert.ok(Math.hypot(...looks.back.at.map((v, i) => v - live.at[i])) < 0.001, 'after the try-on the cone still lies where it fell');
  assert.deepEqual(looks.xray, { on: true, flyer: false }, 'x-ray hides the fallen hat');

  const next = await page.evaluate(() => {
    FF.key('KeyR'); FF.advance(1 / 60, 60, false); FF.key('KeyR', 'keyup');
    for (let i = 0; i < 30 && FF.G.state !== 'aim'; i++) FF.advance(1 / 30, 30, false);
    const at = { state: FF.G.state, ...flyer() };
    FF.Mutators.force(['bighead']);
    FF.key('KeyR'); FF.advance(1 / 60, 60, false); FF.key('KeyR', 'keyup');
    for (let i = 0; i < 30 && FF.G.state !== 'aim'; i++) FF.advance(1 / 30, 30, false);
    const head = new FF.THREE.Vector3(); FF.RV.head.g.updateWorldMatrix(true, false); FF.RV.head.g.getWorldScale(head);
    FF.Outfits.knock(new FF.THREE.Vector3());
    const big = { state: FF.G.state, head: head.x, ...flyer() };
    FF.Mutators.force(null);
    return { at, big };
  });
  assert.equal(next.at.state, 'aim'); assert.equal(next.at.hatOff, false); assert.equal(next.at.hat, true); assert.equal(next.at.visible, false);
  assert.equal(next.big.hatOff, true);
  assert.ok(next.big.head > 1.5, `Big Head is not on (${next.big.head})`);
  assert.ok(Math.abs(next.big.scale - next.big.head) < 0.01, `the flying hat is not head-sized (${next.big.scale} vs ${next.big.head})`);
  await page.context().close();

  // a Safety throw sends the rider flying clear of the cart: the hat goes too
  const safety = await open(browser, seed({ wardrobe: { owned: ['cone'], equipped: { hat: 'cone' } } }), errors, undefined, '?nointro&balanceSeed=safety-guide');
  const thrown = await safety.evaluate(() => {
    FF.manualFrames = true;
    document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
    document.getElementById('startbtn').click(); FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(0.45, 60, false); FF.key('Space', 'keyup');
    for (let i = 0; i < 900 && !FF.run.thrownClear; i++) FF.advance(1 / 60, 60, false);
    return { thrown: !!FF.run.thrownClear, broke: FF.run.injuries.some(x => x.tier >= 3), off: FF.Outfits.hatOff() };
  });
  console.log('safety', JSON.stringify(thrown));
  assert.equal(thrown.thrown, true, 'the Safety run never threw the rider clear');
  assert.equal(thrown.broke, false, 'a bone broke before the throw: the throw alone must knock the hat off');
  assert.equal(thrown.off, true, 'the throw did not knock the hat off');
  await safety.context().close();
  console.log('PASS the hat flies off on a bone-breaking crash, in its replay too');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    if(group.length) {
      await hats(browser, errors);
      await backs(browser, errors);
    }
    if(part==='all'||part==='motion') {
      await motion(browser, errors);
      await hatFlies(browser, errors);
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('outfit-look: PASS');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
