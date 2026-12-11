// Acceptance test for the 1.49 look pass. Sections (pick with argv, default all):
//   shading  baked per-vertex shading on every course's static geometry, the rides, the rider and the crowd
//   bevels   visible box props have rounded edges; triangles stay within 1.2x of 1.49-before; colliders unchanged
//            (FF_RECORD=1 prints the numbers for BEFORE from a build without the bevels)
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

const COURSES = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp'];
const seed = ({ quality = 'performance', rider = 'classic' } = {}) => ({
  'ff-settings-v1': JSON.stringify({ quality, rider, motion: false }),
  'ff-rank-v1': JSON.stringify({ xp: 6000, trail: 'classic' }),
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
  await page.context().close();
}

// course triangles and physics colliders, measured on the build before the bevels (FF_RECORD=1)
const BEFORE = process.env.FF_RECORD ? null : JSON.parse(fs.readFileSync(path.join(__dirname, 'look-before.json'), 'utf8'));
const courseStats = () => {
  let tris = 0;
  FF.courseGroup.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const colliders = FF.STATIC.map(c => { const s = c.desc.shape; return [s.type, ...(s.halfExtents ? [s.halfExtents.x, s.halfExtents.y, s.halfExtents.z] : []), s.radius ?? 0, s.halfHeight ?? 0, s.borderRadius ?? 0, c.desc.translation.x, c.desc.translation.y, c.desc.translation.z].map(v => typeof v === 'number' ? +v.toFixed(4) : v).join(':'); });
  return { tris: Math.round(tris), colliders };
};
async function bevels(browser, errors) {
  const page = await open(browser, seed(), errors);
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

const SECTIONS = { shading, bevels };
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html?nointro`;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
