// Acceptance test for the 1.49 look pass. Sections (pick with argv, default all):
//   shading  baked per-vertex shading on every course's static geometry, the rides, the rider and the crowd
//   bevels   visible box props have rounded edges; triangles stay within 1.2x of 1.49-before; colliders unchanged
//            (FF_RECORD=1 prints the numbers for BEFORE from a build without the bevels)
//   contact  soft contact shadows under the rider, the ride, the characters and the props
//   rim      a sun-coloured rim light on the rider, rides and characters; outlines on the rider and ride
//   quality  the quality setting changes contact strength and anti-aliasing live; the phone setting keeps the new look
//   ambient  foliage sways, 40 leaves or motes drift near the camera, both stop with reduced motion; surface detail
//   shadows  (1.50) the patch fades smoothly to its edge; the crowd stands on ground, never foliage, and casts patches;
//            the Mercy Ramp laundry cart gets its patch; patches lie along smooth slopes; replay moves them with the run
//   signs    civic and freight atlas batches, shared drum geometry and car wash lettering
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(html).pipe(res);
});
let url;

const COURSES = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'mall', 'ramp'];
const seed = ({ quality = 'performance', rider = 'classic' } = {}) => ({
  'ff-settings-v1': JSON.stringify({ quality, rider, motion: false }),
  'ff-rank-v1': JSON.stringify({ xp: 6000, trail: 'classic' }),
  // 12 stars: every ride open
  'ff-course-records-v1': JSON.stringify({ plaza: { best: 1, cleared: Array.from({ length: 12 }, (_, i) => 'fixture' + i) } }),
});

async function open(browser, storage, errors, viewport = { width: 1280, height: 720 }, query = '', seededRandom = false) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(storage => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, storage);
  // the same scenery every load (trees and shrubs are scattered with Math.random), for counts that must repeat
  if (seededRandom) await page.addInitScript(() => { let a = 0x9e3779b9; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
  await page.goto(url + query, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
  return page;
}

async function goCourse(page, id) {
  await page.evaluate(id => {
    if (id === 'ramp') FF.chooseRide('wheelchair');
    const button = document.querySelector(`[data-course="${id}"]`);
    button.hidden = false; button.disabled = false; button.click();
  }, id);
  await page.waitForFunction(id => FF.course.id === id, id, { timeout: 60000 });
}

// colour statistics of a geometry's color attribute (average of r, g, b per vertex)
const statsFn = `(g, from = 0, to = 1) => {
  const c = g.attributes.color; if (!c) return null;
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, h = b.max.y - b.min.y;
  let min = 9, sum = 0, n = 0, baseMin = 9;
  for (let i = 0; i < c.count; i++) {
    const v = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3;
    min = Math.min(min, v); sum += v; n++;
    if (p.getY(i) <= b.min.y + h * 0.1) baseMin = Math.min(baseMin, v);
  }
  return { min, mean: sum / n, baseMin };
}`;

async function shading(browser, errors) {
  const page = await open(browser, seed(), errors);
  for (const id of COURSES) {
    await goCourse(page, id);
    const d = await page.evaluate(src => {
      const stats = eval(src);
      const statics = FF.courseGroup.children.filter(m => m.isMesh && m.userData.static);
      const coloured = statics.filter(m => m.geometry.attributes.color);
      let min = 9, sum = 0, n = 0;
      // colour statistics over pieces whose only colour is the baked shading (foliage carries its own colours)
      for (const m of coloured.filter(m => m.material.userData.lookShaded)) { const s = stats(m.geometry), k = m.geometry.attributes.color.count; min = Math.min(min, s.min); sum += s.mean * k; n += k; }
      // nothing in the scene may ask for vertex colours it does not have (that renders black)
      const black = [];
      FF.scene.traverse(o => {
        if (!(o.isMesh || o.isInstancedMesh) || !o.visible) return;
        for (const mat of [o.material].flat()) if (mat?.vertexColors && !o.geometry.attributes.color) black.push(o.name || o.geometry.type);
      });
      return { statics: statics.length, coloured: coloured.length, min, mean: sum / n, black, shaded: FF.Look.debug().shaded };
    }, statsFn);
    assert.ok(d.statics > 3, `${id}: ${d.statics} static meshes`);
    assert.ok(d.coloured / d.statics >= 0.9, `${id}: ${d.coloured}/${d.statics} static meshes shaded`);
    assert.ok(d.min < 0.85, `${id}: darkest shading ${d.min.toFixed(3)} (no shading)`);
    assert.ok(d.mean > 0.75, `${id}: mean shading ${d.mean.toFixed(3)} (muddy)`);
    assert.deepEqual(d.black, [], `${id}: meshes with vertex colours but no colour attribute`);
    console.log(`  ${id}: ${d.coloured}/${d.statics} shaded, min ${d.min.toFixed(3)}, mean ${d.mean.toFixed(3)}`);
  }
  // the rides, the classic rider and the crowd are shaded at their base
  await goCourse(page, 'plaza');
  await page.evaluate(() => FF.chooseRide('cart'));
  const r = await page.evaluate(src => {
    const stats = eval(src);
    const find = (root, test) => { let hit = null; root.traverse(o => { if (!hit && test(o)) hit = o; }); return hit; };
    const frame = find(FF.scene, o => o.name === 'cart-frame' && o.parent?.parent === FF.scene);   // the player's cart, not a dressing copy
    const torso = find(FF.RV.chest.g, o => o.isMesh && o.geometry.type === 'LatheGeometry');
    const crowd = find(FF.scene, o => o.name === 'crowd-torso');
    return {
      frame: frame && stats(frame.geometry), frameMat: frame?.material.vertexColors,
      torso: torso && stats(torso.geometry), torsoMat: torso?.material.vertexColors,
      crowd: crowd && stats(crowd.geometry),
    };
  }, statsFn);
  for (const [k, s] of Object.entries({ frame: r.frame, torso: r.torso, crowd: r.crowd })) {
    assert.ok(s, `${k}: no colour attribute`);
    assert.ok(s.baseMin < 0.85, `${k}: base shading ${s.baseMin.toFixed(3)}`);
    assert.ok(s.mean > 0.75, `${k}: mean ${s.mean.toFixed(3)} (muddy)`);
  }
  assert.equal(r.frameMat, true, 'cart frame material uses the shading');
  assert.equal(r.torsoMat, true, 'rider shirt material uses the shading');
  console.log(`  frame ${r.frame.baseMin.toFixed(3)}, torso ${r.torso.baseMin.toFixed(3)}, crowd ${r.crowd.baseMin.toFixed(3)}`);
  // every ride's frame is shaded, not only the cart's
  const rides = await page.evaluate(src => {
    const stats = eval(src), out = {};
    for (const ride of FF.Vehicles.list()) {
      const group = ride.show?.[0], frame = group?.userData?.paint?.frame;
      if (!frame) continue;
      const parts = []; group.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && o.material === frame) parts.push(o); });
      const coloured = parts.filter(o => o.geometry.attributes.color);
      out[ride.id] = { parts: parts.length, coloured: coloured.length, mat: frame.vertexColors, s: coloured[0] && stats(coloured[0].geometry) };
    }
    return out;
  }, statsFn);
  for (const id of ['wheelchair', 'wagon', 'chair', 'gurney']) {
    const f = rides[id];
    assert.ok(f && f.parts > 0, `${id}: no frame meshes`);
    assert.equal(f.coloured, f.parts, `${id}: ${f.coloured}/${f.parts} frame meshes shaded`);
    assert.equal(f.mat, true, `${id}: frame material uses the shading`);
    assert.ok(f.s.baseMin < 0.9, `${id}: frame base shading ${f.s.baseMin.toFixed(3)}`);
    assert.ok(f.s.mean > 0.75, `${id}: frame mean ${f.s.mean.toFixed(3)} (muddy)`);
  }
  // baking the same geometry twice leaves it as baked once
  const twice = await page.evaluate(() => {
    const g = new FF.THREE.BoxGeometry(1, 2, 1);
    FF.Look.bake(g); const once = [...g.attributes.color.array];
    FF.Look.bake(g); const again = [...g.attributes.color.array];
    return once.reduce((m, v, i) => Math.max(m, Math.abs(v - again[i])), 0);
  });
  assert.ok(twice < 1e-6, `baked twice: colours moved ${twice}`);
  // a macroVar program differs exactly when its shader does (the cache key covers every literal in the source)
  const macro = await page.evaluate(() => {
    const src = (scl, amt) => {
      const m = new FF.THREE.MeshStandardMaterial(); FF.macroVar(m, amt, scl);
      const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
      m.onBeforeCompile(sh, null);
      return { key: m.customProgramCacheKey(), frag: sh.fragmentShader };
    };
    const a = src(0.12001, 0.2), b = src(0.12004, 0.2);
    return { sameKey: a.key === b.key, sameSource: a.frag === b.frag };
  });
  assert.equal(macro.sameKey, macro.sameSource, `macroVar: key ${macro.sameKey ? 'shared' : 'split'} but source ${macro.sameSource ? 'same' : 'differs'}`);
  // lit windows on the course's own buildings follow the clock (the shaded copies, not only the shared originals)
  const glow = await page.evaluate(() => {
    const clones = new Set();
    FF.courseGroup.traverse(o => { if (o.isMesh && o.material?.userData?.lookShaded && o.material.emissiveMap === FF.MAT.cityB.emissiveMap) clones.add(o.material); });
    const read = mode => { FF.Lighting.setMode(mode); FF.advance(3, 30, true); return [...clones].map(m => m.emissiveIntensity); };
    const day = read('day'), dusk = read('dusk'); FF.Lighting.setMode('auto');
    return { n: clones.size, day, dusk, ref: FF.MAT.cityB.emissiveIntensity };
  });
  assert.ok(glow.n >= 1, 'plaza: no shaded facades');
  for (let i = 0; i < glow.n; i++) assert.ok(glow.dusk[i] > glow.day[i] + 0.2, `facade ${i}: windows ${glow.day[i]} at midday, ${glow.dusk[i]} at dusk`);
  console.log(`  ride frames ${Object.entries(rides).map(([k, f]) => `${k} ${f.coloured}/${f.parts}`).join(', ')}; ${glow.n} facades glow ${glow.day[0]} -> ${glow.dusk[0]}`);
  await page.context().close();
}

// course triangles and physics colliders, measured on the build before the bevels (FF_RECORD=1)
const BEFORE = process.env.FF_RECORD ? null : JSON.parse(fs.readFileSync(path.join(__dirname, 'look-before.json'), 'utf8'));
const courseStats = () => {
  let tris = 0;
  // built course geometry only: the spectators' skinned bodies load in their own time, so counting them would make the
  // total depend on when it is read
  FF.courseGroup.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const colliders = FF.STATIC.map(c => { const s = c.desc.shape; return [s.type, ...(s.halfExtents ? [s.halfExtents.x, s.halfExtents.y, s.halfExtents.z] : []), s.radius ?? 0, s.halfHeight ?? 0, s.borderRadius ?? 0, c.desc.translation.x, c.desc.translation.y, c.desc.translation.z].map(v => typeof v === 'number' ? +v.toFixed(4) : v).join(':'); });
  return { tris: Math.round(tris), colliders };
};
async function bevels(browser, errors) {
  const page = await open(browser, seed(), errors, undefined, '', true);
  const out = {};
  for (const id of [...COURSES.slice(1), 'plaza']) {
    await goCourse(page, id);
    // models load asynchronously: read once the count holds steady
    let d = await page.evaluate(`(${courseStats})()`);
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(1000);
      const again = await page.evaluate(`(${courseStats})()`);
      if (again.tris === d.tris) break;
      d = again;
    }
    d.bevelled = await page.evaluate(id => FF.Look?.debug().bevelled?.[id] ?? 0, id);
    out[id] = { tris: d.tris, colliders: d.colliders };
    if (process.env.FF_RECORD) { console.log(`  ${id}: ${d.tris} triangles, ${d.colliders.length} colliders`); continue; }
    assert.ok(d.bevelled >= 8, `${id}: ${d.bevelled} bevelled boxes`);
    assert.ok(d.tris <= BEFORE[id].tris * 1.2, `${id}: ${d.tris} triangles, before ${BEFORE[id].tris}`);
    assert.deepEqual(d.colliders, BEFORE[id].colliders, `${id}: colliders changed`);
    console.log(`  ${id}: ${d.bevelled} bevelled, ${d.tris} triangles (before ${BEFORE[id].tris}), ${d.colliders.length} colliders`);
  }
  if (process.env.FF_RECORD) fs.writeFileSync(process.env.FF_RECORD, JSON.stringify(out));
  await page.context().close();
}

async function contact(browser, errors) {
  const page = await open(browser, seed(), errors, undefined, '?nointro&balanceSeed=contact');
  // The guard streams in independently. Compare two populated aim frames
  // so a late guard arrival cannot add a single patch to just the second count.
  await page.waitForFunction(() => FF.Guard.visible, null, { timeout: 120000 });
  // at aim on the plaza: patches for the rider, the ride and the props, the ride's flat on the ground under the cart
  const aim = await page.evaluate(() => {
    FF.manualFrames = true;
    document.getElementById('startbtn').click(); FF.advance(0.3, 30, true);
    const c = FF.Look.debug().contacts, ride = c.list.find(e => e.name === 'ride'), t = FF.cart.translation();
    return { count: c.count, spectators: FF.Crowd.people.length, opacity: c.opacity, ride, cart: { x: t.x, z: t.z }, ground: ride && FF.course.groundAt(ride.x, ride.z) };
  });
  assert.equal(aim.spectators, 40, 'plaza fills the performance crowd cap without overshooting');
  assert.ok(aim.count >= 6, `plaza contacts ${aim.count}`);
  assert.equal(aim.opacity, 0.55, 'performance opacity');
  assert.ok(aim.ride, 'ride patch');
  assert.ok(Math.abs(aim.ride.y - aim.ground) < 0.05, `ride patch ${aim.ride.y.toFixed(3)} vs ground ${aim.ground.toFixed(3)}`);
  assert.ok(Math.hypot(aim.ride.x - aim.cart.x, aim.ride.z - aim.cart.z) < 0.1, 'ride patch under the cart at aim');
  // through a run: the ride's patch follows the cart; nothing more than 2.5 m up shows a patch
  const runInfo = await page.evaluate(() => {
    let worst = 0, high = 0, n = 0;
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.9; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
    for (let i = 0; i < 600 && FF.G.state !== 'report'; i++) {
      FF.advance(1 / 30, 30, false);
      const c = FF.Look.debug().contacts;
      if (FF.G.state === 'rolling') { const r = c.list.find(e => e.name === 'ride'), t = FF.cart.translation(); worst = Math.max(worst, Math.hypot(r.x - t.x, r.z - t.z)); n++; }
      for (const e of c.list) if (e.height > 2.5 && e.opacity > 0) high++;
    }
    return { worst, high, n };
  });
  assert.ok(runInfo.n > 5, `rolling frames ${runInfo.n}`);
  assert.ok(runInfo.worst < 0.1, `ride patch strayed ${runInfo.worst.toFixed(3)} m from the cart`);
  assert.equal(runInfo.high, 0, 'patches shown for objects above 2.5 m');
  // a probe lifted 3 m shows no patch; on the ground it shows the full opacity
  const probe = await page.evaluate(() => {
    const o = new FF.THREE.Object3D(); FF.scene.add(o);
    const g = FF.course.groundAt(0, 4); o.position.set(0, g + 3, 4); o.updateMatrixWorld();
    FF.Look.contact.add(o, 0.5, 'probe'); FF.advance(0, 60, false); FF.Look.update(1 / 60);
    const up = FF.Look.debug().contacts.list.find(e => e.name === 'probe').opacity;
    o.position.y = g; o.updateMatrixWorld(); FF.Look.update(1 / 60);
    const down = FF.Look.debug().contacts.list.find(e => e.name === 'probe').opacity;
    FF.Look.contact.remove(o); FF.scene.remove(o);
    return { up, down };
  });
  assert.equal(probe.up, 0, 'probe 3 m up');
  assert.ok(probe.down > 0.5, `probe on the ground ${probe.down}`);
  // one draw call for every patch
  const calls = await page.evaluate(() => {
    const draw = () => { FF.renderer.info.reset(); FF.renderer.info.autoReset = false; FF.renderer.render(FF.scene, FF.camera); const n = FF.renderer.info.render.calls; FF.renderer.info.autoReset = true; return n; };
    const on = draw(); FF.Look.contactMesh.visible = false; const off = draw(); FF.Look.contactMesh.visible = true;
    return on - off;
  });
  assert.equal(calls, 1, `contact draw calls ${calls}`);
  // The cold return needs a frame for Crowd.update to rebuild the spectator shadows.
  await page.evaluate(() => FF.key('Escape'));
  const first = aim.count;
  for (const round of [1, 2]) for (const id of [...COURSES.slice(1), 'plaza']) await goCourse(page, id);
  const again = await page.evaluate(() => {
    FF.chooseRide('cart');
    document.getElementById('startbtn').click();
    FF.advance(0.3, 30, true);
    if (FF.G.state !== 'aim' || !FF.Guard.visible) throw Error('Incomplete scene after returning to plaza');
    return FF.Look.debug().contacts.count;
  });
  assert.equal(again, first, `plaza contacts after two rounds: ${again}, first ${first}`);
  console.log(`  plaza ${first} contacts, ride patch ${runInfo.worst.toFixed(3)} m off at worst, 1 draw call`);
  await page.context().close();
}

async function rim(browser, errors) {
  const RIDES = ['cart', 'wheelchair', 'wagon', 'chair', 'gurney'];
  const page = await open(browser, seed(), errors, undefined, '?nointro&balanceSeed=rim');
  const d = await page.evaluate(async rides => {
    FF.manualFrames = true;
    document.getElementById('startbtn').click(); FF.advance(0.3, 30, true);
    const find = (root, test) => { let hit = null; root.traverse(o => { if (!hit && test(o)) hit = o; }); return hit; };
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const torso = find(FF.RV.chest.g, o => o.isMesh && o.geometry.type === 'LatheGeometry');
    const frame = find(FF.scene, o => o.name === 'cart-frame' && o.parent?.parent === FF.scene);
    const out = { torso: !!torso?.material.userData.lookRim, frame: !!frame?.material.userData.lookRim, rides: {} };
    // every ride shows an outline of its own at aim
    for (const id of rides) {
      FF.chooseRide(id); FF.advance(0.1, 30, true);
      if (FF.Vehicles.current.id !== id) { out.rides[id] = 'not chosen'; continue; }
      const lines = []; FF.scene.traverse(o => { if (o.userData.lookOutline && shown(o)) lines.push(o); });
      out.rides[id] = lines.length;
    }
    FF.chooseRide('cart'); FF.advance(0.1, 30, true);
    const riderLines = []; FF.scene.traverse(o => { if (o.userData.outline && shown(o)) riderLines.push(o); });
    out.riderLines = riderLines.length;
    // x-ray hides every outline, and they come back after
    FF.G.xrayT = 1; for (let i = 0; i < 20 && !FF.G.xrayOn; i++) { FF.G.xrayT = 1; FF.advance(1 / 30, 30, false); }
    out.xrayOn = FF.G.xrayOn; FF.advance(0, 30, true);
    const tint = () => { const c = FF.Look.sunTint.value; return c.r + c.g + c.b; };
    out.rimXray = tint();
    let xray = 0; FF.scene.traverse(o => { if ((o.userData.lookOutline || o.userData.outline) && shown(o)) xray++; });
    FF.G.xrayT = 0; for (let i = 0; i < 60 && FF.G.xrayOn; i++) FF.advance(1 / 30, 30, false);
    let after = 0; FF.scene.traverse(o => { if (o.userData.lookOutline && shown(o)) after++; });
    out.xray = xray; out.after = after; FF.advance(0, 30, true); out.rimAfter = tint();
    // every opaque standard material a worn item uses carries the rim
    const bare = [];
    FF.scene.traverse(o => {
      if (!/^outfit-/.test(o.name)) return;
      o.traverse(m => { if (m.isMesh) for (const mat of [m.material].flat()) if (mat.isMeshStandardMaterial && !mat.transparent && !mat.userData.lookRim) bare.push(o.name); });
    });
    out.outfitBare = [...new Set(bare)];
    // the outline's cost in draw calls at aim
    const draw = () => { FF.renderer.info.autoReset = false; FF.renderer.info.reset(); FF.renderer.render(FF.scene, FF.camera); const n = FF.renderer.info.render.calls; FF.renderer.info.autoReset = true; return n; };
    out.callsOn = draw(); FF.Look.setOutlines(false); out.callsOff = draw(); FF.Look.setOutlines(true);
    // the medic's materials are rimmed once she loads
    await FF.Medic.load(); FF.advance(0.05, 30, false);
    let medic = 0; FF.scene.traverse(o => { if (o.isSkinnedMesh && o.material?.userData?.lookRim) medic++; });
    out.debug = FF.Look.debug(); out.medicLoaded = FF.Medic.loaded; out.medic = medic;
    return out;
  }, RIDES);
  assert.equal(d.torso, true, 'rider shirt rimmed');
  assert.equal(d.frame, true, 'cart frame rimmed');
  assert.ok(d.debug.rimmed >= 3, `rimmed ${d.debug.rimmed}`);
  for (const id of RIDES) assert.ok(d.rides[id] >= 1, `${id}: ${d.rides[id]} outlines`);
  assert.ok(d.riderLines >= 2, `rider outlines ${d.riderLines}`);
  assert.ok(d.debug.outlines >= 2, `Look outlines ${d.debug.outlines}`);
  assert.equal(d.xrayOn, true, 'x-ray held');
  assert.equal(d.xray, 0, 'outlines shown in x-ray');
  assert.ok(d.after >= 1, 'outlines back after x-ray');
  assert.equal(d.rimXray, 0, `rim light ${d.rimXray.toFixed(3)} in x-ray`);
  assert.ok(d.rimAfter > 0.5, `rim light ${d.rimAfter.toFixed(3)} after x-ray`);
  assert.deepEqual(d.outfitBare, [], 'worn items without the rim');
  assert.ok(d.callsOn - d.callsOff <= d.callsOff * 0.1, `outlines cost ${d.callsOn - d.callsOff} of ${d.callsOff} draw calls`);
  assert.equal(d.medicLoaded, true, 'medic loads');
  assert.ok(d.medic >= 1, 'medic rimmed');
  // the Meshy rider's outline is skinned to the same skeleton as the body
  const meshy = await open(browser, seed({ rider: 'meshy' }), errors);
  const m = await meshy.evaluate(async () => {
    for (let i = 0; i < 240 && !FF.MeshyRider.active; i++) await new Promise(r => setTimeout(r, 250));
    let shell = null, body = null;
    FF.scene.traverse(o => { if (o.isSkinnedMesh && /outline/.test(o.name)) shell = o; });
    if (shell) shell.parent.traverse(o => { if (o.isSkinnedMesh && o !== shell && !body) body = o; });
    return { shell: !!shell, skinned: !!shell?.isSkinnedMesh, same: !!body && shell.skeleton === body.skeleton, rim: !!body?.material.userData.lookRim };
  });
  assert.equal(m.shell, true, 'Meshy outline');
  assert.equal(m.same, true, 'Meshy outline bound to the body skeleton');
  assert.equal(m.rim, true, 'Meshy body rimmed');
  console.log(`  rimmed ${d.debug.rimmed}, ride outlines ${JSON.stringify(d.rides)}, rider ${d.riderLines}, draw calls ${d.callsOff} -> ${d.callsOn}`);
  await meshy.context().close();
  await page.context().close();
}

async function ambient(browser, errors) {
  const page = await open(browser, seed(), errors);
  const watch = () => page.evaluate(async () => {
    const first = FF.Ambient.debug();
    await new Promise(resolve => setTimeout(resolve, 1000));
    const last = FF.Ambient.debug();
    const moved = Math.max(...first.sample.map((v, i) => Math.abs(v - last.sample[i])));
    return { ...last, moved };
  });
  // the plaza behind the title: foliage sways on the shared leaf and hedge materials, 40 particles drift near the camera
  const plaza = await watch();
  const swaying = await page.evaluate(() => {
    const names = new Set(); FF.courseGroup.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (m.userData.lookSway) names.add(m.uuid); });
    return names.size;
  });
  assert.ok(plaza.sway > 0, `sway ${plaza.sway}`);
  assert.ok(swaying >= 2, `swaying materials on the plaza ${swaying}`);
  assert.equal(plaza.particles, 40, 'particles');
  assert.equal(plaza.near, 40, 'every particle within 25 m of the camera');
  assert.ok(plaza.moved > 0.02, `particles drift ${plaza.moved}`);
  assert.equal(plaza.moving, true, 'moving');
  // (1.50) the leaf mask is a leaf: long across, narrow top to bottom, clear in the corners (green channel, as three reads it)
  const leaf = await page.evaluate(() => {
    const img = FF.scene.getObjectByName('ambient-particles').material.alphaMap.image, d = img.getContext('2d').getImageData(0, 0, 32, 32).data;
    const g = (x, y) => d[(y * 32 + x) * 4 + 1];
    return { centre: g(16, 16), across: g(26, 15), above: g(16, 4), corner: g(1, 1) };
  });
  assert.ok(leaf.centre > 200 && leaf.across > 200, `leaf mask body ${JSON.stringify(leaf)}`);
  assert.ok(leaf.above < 50 && leaf.corner < 50, `leaf mask outline ${JSON.stringify(leaf)}`);
  // respawned leaves grow in rather than pop: right after the camera jumps away, every particle is still tiny
  const grow = await page.evaluate(() => {
    const save = FF.camera.position.clone(); FF.camera.position.x += 200; FF.camera.updateMatrixWorld();
    FF.Ambient.update(1 / 60); const d = FF.Ambient.debug();
    FF.camera.position.copy(save); FF.camera.updateMatrixWorld(); FF.Ambient.update(1 / 60);
    return { closest: d.closest, young: d.ages.filter(a => a < 0.1).length };
  });
  assert.equal(grow.young, 40, `respawned particles ${grow.young}`);
  assert.ok(!Number.isFinite(grow.closest), `freshly respawned particles drawn full size at ${grow.closest} m`);
  // reduced motion from the Settings toggle: no sway, particles hold still
  await page.evaluate(() => { const box = document.getElementById('motion'); box.checked = true; box.dispatchEvent(new Event('input')); });
  const still = await watch();
  assert.equal(still.sway, 0, 'no sway with reduced motion');
  assert.equal(still.moved, 0, 'particles still with reduced motion');
  assert.equal(still.moving, false, 'not moving');
  const uploads = await page.evaluate(() => { const a = FF.Ambient.debug().uploads; FF.Ambient.update(1 / 60); FF.Ambient.update(1 / 60); return FF.Ambient.debug().uploads - a; });
  assert.equal(uploads, 0, `held still, the particle matrices re-uploaded ${uploads} times with the camera at rest`);
  await page.evaluate(() => { const box = document.getElementById('motion'); box.checked = false; box.dispatchEvent(new Event('input')); });
  // every course twice: still one set of 40
  for (let round = 0; round < 2; round++) for (const id of COURSES) await goCourse(page, id);
  const after = await page.evaluate(() => {
    let meshes = 0; FF.scene.traverse(o => { if (o.name === 'ambient-particles') meshes++; });
    return { ...FF.Ambient.debug(), meshes };
  });
  assert.equal(after.particles, 40, 'particles after every course twice');
  assert.equal(after.meshes, 1, 'one particle mesh');
  // surface detail: painted metal, walls and plastics carry the world-space variation, each with its own program key
  const macro = await page.evaluate(() => {
    const keys = {};
    for (const k of ['paint', 'darkMetal', 'brick', 'red', 'white', 'black', 'conc', 'pavers']) keys[k] = { on: !!FF.MAT[k].userData.macroVar, key: FF.MAT[k].customProgramCacheKey() };
    return keys;
  });
  for (const [k, v] of Object.entries(macro)) {
    assert.ok(v.on, `${k} has macroVar`);
    assert.ok(v.key.includes('macro'), `${k} program key ${v.key.slice(0, 40)}`);
  }
  assert.notEqual(macro.conc.key, macro.pavers.key, 'different settings, different programs');
  console.log(`  sway ${plaza.sway.toFixed(3)} on ${swaying} materials, drift ${plaza.moved.toFixed(2)} m/s, ${after.particles} particles`);
  await goCourse(page, 'plaza');
  // through a run on the plaza, nothing is drawn close to the lens
  const lens = await page.evaluate(() => {
    FF.manualFrames = true;
    document.getElementById('startbtn').click(); FF.advance(0.3, 30, true);
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.9; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
    let closest = Infinity;
    for (let i = 0; i < 300 && FF.G.state !== 'report'; i++) { FF.advance(1 / 30, 30, false); closest = Math.min(closest, FF.Ambient.debug().closest); }
    return closest;
  });
  assert.ok(lens >= 1.2, `a particle drawn ${lens.toFixed(2)} m from the lens`);
  await page.context().close();
}

async function quality(browser, errors) {
  const page = await open(browser, seed(), errors, undefined, '?nointro&balanceSeed=quality');
  const read = () => page.evaluate(() => { FF.advance(0.1, 30, true); const d = FF.Look.debug(); return { opacity: d.contacts.opacity, shown: d.contacts.shown, rimmed: d.rimmed, fxaa: FF.antialiasPass.enabled, sway: FF.Ambient.debug().sway }; });
  const pick = q => page.evaluate(q => { const s = document.getElementById('quality'); s.value = q; s.dispatchEvent(new Event('input')); }, q);
  await page.evaluate(() => { FF.manualFrames = true; document.getElementById('startbtn').click(); });
  const perf = await read();
  await pick('high'); const high = await read();
  await pick('performance'); const back = await read();
  assert.equal(perf.opacity, 0.55, 'performance contact strength');
  assert.equal(high.opacity, 0.3, 'high contact strength, no reload');
  assert.equal(back.opacity, 0.55, 'back on performance');
  assert.ok(perf.shown > 0, `contacts shown on performance ${perf.shown}`);
  assert.ok(perf.rimmed > 0, 'rim light on performance');
  assert.ok(perf.sway > 0, 'foliage sways on performance');
  assert.equal(high.fxaa, true, 'anti-aliasing on high');
  assert.equal(back.fxaa, perf.fxaa, 'anti-aliasing returns with the setting');
  assert.equal(perf.fxaa, PHONE_FXAA, 'anti-aliasing on performance as measured');
  console.log(`  contacts ${perf.opacity} -> ${high.opacity} -> ${back.opacity}, ${perf.shown} shown; fxaa on performance ${perf.fxaa}`);
  await page.context().close();
}
// decided by the iPhone 13 measurement in 1.49 (HANDOFF-1.49.md)
const PHONE_FXAA = true;

async function shadows(browser, errors) {
  const page = await open(browser, seed(), errors, undefined, '?nointro&balanceSeed=shadows');
  // three.js reads an alpha map's green channel: it must fall from the centre to the edge
  const fall = await page.evaluate(() => {
    FF.Look.update(1 / 60);
    const img = FF.Look.contactMesh.material.alphaMap.image, d = img.getContext('2d').getImageData(0, 0, 64, 64).data;
    return [32, 40, 48, 56, 62].map(x => d[(32 * 64 + x) * 4 + 1]);
  });
  for (let i = 1; i < fall.length; i++) assert.ok(fall[i] < fall[i - 1], `alpha map green ${fall.join(' ')}`);
  assert.ok(fall[0] > 200 && fall[fall.length - 1] < 30, `alpha map green ${fall.join(' ')}`);
  // the crowd: twenty fresh placements on three leafy courses, every spectator over ground (never a tree or hedge),
  // each with a patch at its feet
  let placed = 0;
  for (const id of ['plaza', 'skatepark', 'carwash']) {
    if (id !== 'plaza') await goCourse(page, id);
    const r = await page.evaluate(n => {
      const T = FF.THREE, ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
      let bad = [], people = 0, patches = 0;
      for (let k = 0; k < n; k++) {
        FF.courseGroup.userData.crowd = undefined; FF.Crowd.update(1 / 60);
        const meshes = []; FF.courseGroup.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && !/^crowd/.test(o.name)) meshes.push(o); });
        for (const s of FF.Crowd.people) {
          ray.set(new T.Vector3(s.x, s.y + 0.05, s.z), down); ray.far = 0.3;
          const hit = ray.intersectObjects(meshes, false)[0];
          if (hit && hit.object.material?.userData?.lookSway) bad.push(`${s.x.toFixed(1)},${s.y.toFixed(1)},${s.z.toFixed(1)}`);
          people++;
        }
      }
      FF.Look.update(1 / 60);
      const c = FF.Look.debug().contacts;
      patches = c.list.filter(e => e.name === 'crowd' && Math.abs(e.height) < 0.02).length;
      return { bad, people, patches, now: FF.Crowd.people.length, shown: c.shown, cap: c.cap, count: c.count };
    }, id === 'plaza' ? 8 : 6);
    assert.deepEqual(r.bad, [], `${id}: spectators standing on foliage`);
    assert.ok(r.patches >= r.now && r.now > 5, `${id}: ${r.patches} crowd patches for ${r.now} spectators`);
    assert.ok(r.count <= r.cap, `${id}: ${r.count} contacts over the cap ${r.cap}`);
    placed += r.people;
  }
  // Mercy Ramp: the laundry cart on the wide platform has its patch; a probe on the first flight lies along it
  await goCourse(page, 'ramp');
  const ramp = await page.evaluate(() => {
    FF.Look.update(1 / 60);
    const laundry = FF.Look.debug().contacts.list.find(e => e.name === 'prop' && Math.hypot(e.x - 2.25, e.z + 5.2) < 0.5);
    const o = new FF.THREE.Object3D(); FF.scene.add(o);
    const out = {};
    for (const [k, z] of [['flight', 4], ['flat', -8]]) {
      o.position.set(0, FF.course.groundAt(0, z), z); o.updateMatrixWorld();
      FF.Look.contact.add(o, 0.45, 'probe', { rest: 0 }); FF.Look.update(1 / 60);
      const p = FF.Look.debug().contacts.list.find(e => e.name === 'probe');
      const d = 0.2, slope = Math.atan(Math.abs(FF.course.groundAt(0, z + d) - FF.course.groundAt(0, z - d)) / (2 * d)) * 180 / Math.PI;
      out[k] = { tilt: p.tilt, slope }; FF.Look.contact.remove(o);
    }
    FF.scene.remove(o);
    return { laundry: laundry && { opacity: laundry.opacity, height: laundry.height }, ...out };
  });
  assert.ok(ramp.laundry && ramp.laundry.opacity > 0.3, `laundry cart patch ${JSON.stringify(ramp.laundry)}`);
  assert.ok(ramp.flight.slope > 5 && Math.abs(ramp.flight.tilt - ramp.flight.slope) < 3, `flight patch tilt ${ramp.flight.tilt.toFixed(1)} vs slope ${ramp.flight.slope.toFixed(1)}`);
  assert.ok(ramp.flat.tilt < 0.5, `flat patch tilt ${ramp.flat.tilt.toFixed(1)}`);
  console.log(`  alpha ${fall.join('>')}, ${placed} spectators placed none on foliage, laundry patch ${ramp.laundry.opacity.toFixed(2)}, flight tilt ${ramp.flight.tilt.toFixed(1)} for slope ${ramp.flight.slope.toFixed(1)}`);
  await page.context().close();
}

async function replayShadows(browser, errors) {
  const page = await open(browser, seed(), errors, undefined, '?nointro&balanceSeed=replayshadow');
  await page.evaluate(() => {
    FF.manualFrames = true;
    document.getElementById('startbtn').click(); FF.advance(0.3, 30, true);
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.85; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
    let pressed = false;
    for (let i = 0; i < 900 && FF.G.state !== 'report'; i++) {
      if (!pressed && FF.G.riderAttached && !document.getElementById('huckCue').hidden) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); pressed = true; }
      FF.advance(1 / 30, 30, false);
    }
  });
  await page.waitForSelector('#replaybtn', { timeout: 30000 });
  const r = await page.evaluate(() => {
    document.getElementById('replaybtn').click();
    const out = [];
    const scrub = document.getElementById('replay-time');
    for (const f of [0, 0.5, 1]) {
      scrub.value = String(Number(scrub.min) + (Number(scrub.max) - Number(scrub.min)) * f); scrub.dispatchEvent(new Event('input', { bubbles: true }));
      FF.advance(1 / 30, 1, false);
      const c = FF.Look.debug().contacts, ride = c.list.find(e => e.name === 'ride');
      out.push({ f, ride: ride && { x: ride.x, z: ride.z }, rider: c.list.some(e => e.name === 'rider'), attached: FF.Replay.riderAttached });
    }
    return out;
  });
  const start = r[0];
  assert.ok(start.ride, 'ride patch at replay start');
  assert.equal(start.rider, false, 'no separate rider patch before the bail');
  assert.equal(start.attached, true, 'replay start: rider in the ride');
  const end = r[2];
  assert.equal(end.attached, false, 'replay end: rider thrown clear');
  assert.ok(Math.hypot(start.ride.x - end.ride.x, start.ride.z - end.ride.z) > 3, `ride patch moved with the replay: start ${JSON.stringify(start.ride)} end ${JSON.stringify(end.ride)}`);
  console.log(`  replay: ride patch moved ${Math.hypot(start.ride.x - end.ride.x, start.ride.z - end.ride.z).toFixed(1)} m start to end; rider patch only after the bail`);
  await page.context().close();
}

async function signs(browser, errors) {
  // (1.50) every Suds City board's lettering fits inside its board
  const page = await open(browser, seed(), errors);
  // A separate material per board would undo the draw-call savings. Check the
  // actual merged meshes and all UVs, including the inset from the atlas edges.
  for (const [id, venue] of [['plaza', 'civic'], ['loading-dock', 'freight']]) {
    await goCourse(page, id);
    const art = await page.evaluate(venue => {
      const out = { draws: 0, faces: 0, inset: true, drums: 0, drumShapes: 0 };
      const drums = new Set();
      FF.courseGroup.traverse(o => {
        if (!o.isMesh) return;
        if (o.geometry.name === 'freight-drum') { out.drums++; drums.add(o.geometry); }
        if (o.material.map?.image?.dataset?.venue !== venue) return;
        out.draws++;
        const uv = o.geometry.attributes.uv;
        out.inset &&= uv.array.every(v => v > 0 && v < 1);
        out.faces += (o.geometry.index?.count ?? uv.count) / 6;
      });
      out.drumShapes = drums.size;
      return out;
    }, venue);
    assert.equal(art.draws, 1, id + ' sign atlas in one draw');
    assert.ok(art.faces >= 20 && art.inset, id + ' panels fit inside the atlas');
    if (id === 'loading-dock') {
      assert.equal(art.drums, 6, 'six independent freight drums');
      assert.equal(art.drumShapes, 1, 'the six drums share one geometry');
    }
    console.log(`  ${id}: ${art.faces} panels in one draw`);
  }
  await goCourse(page, 'carwash');
  const wash = await page.evaluate(() => {
    let atlas=0, brushes=0;
    const shapes = new Set();
    FF.courseGroup.traverse(o=>{
      if (o.material?.map?.image?.dataset?.venue==='wash') atlas++;
      if (o.geometry?.name==='wash-brush') { brushes++; shapes.add(o.geometry); }
    });
    return [atlas,brushes,shapes.size];
  });
  assert.deepEqual(wash,[1,5,2],'one sign sheet and five brushes sharing two geometries');
  const boards = await page.evaluate(() => {
    const out = []; const seen = new Set();
    FF.courseGroup.traverse(o => { for (const m of [o.material].flat()) { const img = m?.map?.image; if (img?.dataset?.label && !seen.has(img)) { seen.add(img); out.push({ label: img.dataset.label, fit: +img.dataset.fit }); } } });
    return out;
  });
  const marquee = boards.find(b => b.label === 'SUDS CITY CAR WASH');
  assert.ok(marquee, `marquee board among ${boards.map(b => b.label).join(', ')}`);
  for (const b of boards) assert.ok(b.fit <= 0.93, `${b.label}: lettering ${(b.fit * 100).toFixed(0)}% of the board`);
  console.log(`  ${boards.length} boards fit; marquee ${(marquee.fit * 100).toFixed(0)}% of its width`);
  await page.context().close();
}

const SECTIONS = { shading, bevels, contact, rim, ambient, quality, shadows, replay: replayShadows, signs };
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html?nointro`;
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const pick = process.argv.slice(2);
  try {
    for (const [name, fn] of Object.entries(SECTIONS)) {
      if (pick.length && !pick.includes(name)) continue;
      console.log(name);
      await fn(browser, errors);
    }
    assert.deepEqual(errors, [], 'page errors');
    console.log('look: PASS');
  } finally {
    await browser.close(); server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
