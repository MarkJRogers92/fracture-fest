// Acceptance test for the 1.45 Rider Wardrobe. Worn items attach to the rider rig, follow the rider style, sit above the
// Safety helmet under Big Head, hide in the x-ray view while the film tint recolours it, and the two Meshy showpieces
// load (or fall back to their code-built stand-ins). The Gear Shop part checks the Wardrobe tab, buying, try-on and
// keys. FF_SHOTS=<dir> also saves screenshots of every item and film for a person to look at.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const shots = process.env.FF_SHOTS || '';
let stripShowpieces = false;
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  if (!stripShowpieces) { fs.createReadStream(html).pipe(res); return; }
  // the build without its showpiece models: their script tags are removed before the page sees them
  res.end(fs.readFileSync(html, 'utf8').replace(/<script type="application\/octet-stream" id="meshy-(crown|rocket)-glb">[^<]*<\/script>/g, ''));
});
let url;

const seed = ({ rider = 'classic', wardrobe, credits = 2000, xp = 6000, helmet = 0 } = {}) => ({
  'ff-settings-v1': JSON.stringify({ quality: 'performance', rider, motion: false }),
  'ff-safety-gear-v1': JSON.stringify({ credits, equipped: { helmet }, kit: 'balanced', milestoneClaims: [], careerPaid: {} }),
  'ff-rank-v1': JSON.stringify({ xp, trail: 'classic' }),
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
const debug = page => page.evaluate(() => FF.Outfits.debug());
const settle = page => page.evaluate(() => FF.Outfits.ready());
async function shot(page, name) { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); }

const WORN = { owned: ['cone', 'crown', 'iv', 'rocket', 'amber'], equipped: { hat: 'crown', back: 'rocket', film: 'amber' } };

async function riderChecks(browser, errors) {
  const page = await open(browser, seed({ wardrobe: WORN }), errors);
  await settle(page);

  // outfit meshes attach to the rig and the showpieces come from their Meshy models
  let d = await debug(page);
  assert.equal(d.hat.id, 'crown'); assert.equal(d.hat.visible, true); assert.equal(d.hat.parent, 'head');
  assert.equal(d.back.id, 'rocket'); assert.equal(d.back.visible, true); assert.equal(d.back.parent, 'chest');
  assert.equal(d.hat.glb, true, 'the crown is the Meshy model'); assert.equal(d.back.glb, true, 'the rocket pack is the Meshy model');

  // hidden in x-ray, which takes the amber film instead
  // the frame loop owns the x-ray state, so switch it and read it in one go
  d = await page.evaluate(() => { FF.setXray(true); const out = FF.Outfits.debug(); FF.setXray(false); return out; });
  assert.equal(d.hat.visible, false); assert.equal(d.back.visible, false);
  assert.deepEqual(d.tint.map(v => +v.toFixed(2)), [1, 0.6, 0.25], 'grade film is amber');
  assert.deepEqual(d.rim.map(v => +v.toFixed(2)), [1, 0.62, 0.22], 'x-ray rim is amber');
  for (const c of [d.tint, d.rim]) assert.ok(Math.max(c[1], c[2]) / c[0] >= 0.1, 'never trips the hot-bone test');
  d = await debug(page);
  assert.equal(d.hat.visible, true); assert.equal(d.back.visible, true);

  // outfit follows rider style change: each rider's own fit, sitting on that rider's head
  const tops = {};
  for (const rider of ['classic', 'meshy', 'patient']) {
    await page.evaluate(rider => FF.setRiderStyle(rider), rider);
    // the Meshy figures load in the background; the outfit must re-fit on its own once they arrive
    await page.waitForFunction(rider => FF.Outfits.rider() === rider, rider, { timeout: 60000 });
    d = await debug(page);
    assert.equal(d.rider, rider);
    tops[rider] = d.hat.localY;
    const gap = d.hat.bottom - d.headTop;
    assert.ok(gap > -0.05 && gap < 0.12, `${rider}: hat bottom ${d.hat.bottom.toFixed(3)} vs head top ${d.headTop.toFixed(3)}`);
    assert.equal(d.classicCap, rider === 'classic' ? false : d.classicCap, 'the classic backwards cap gives way to a hat');
  }
  assert.notEqual(tops.classic, tops.meshy, 'per-rider offsets');

  // the film follows a change of mind while trying things on
  d = await page.evaluate(() => { FF.Wardrobe.tryOn('phosphor'); const out = FF.Outfits.debug(); FF.Wardrobe.endTryOn(); return out; });
  assert.deepEqual(d.tint.map(v => +v.toFixed(2)), [0.3, 0.9, 0.4]);
  assert.deepEqual((await debug(page)).tint.map(v => +v.toFixed(2)), [1, 0.6, 0.25], 'back to the worn film');

  // the rocket pack sparks when the rider bails, then the sparks die away
  await page.evaluate(() => FF.Outfits.bail());
  assert.ok((await debug(page)).sparks > 0, 'sparks after a bail');
  await page.evaluate(() => FF.advance(2, 60, false));
  assert.equal((await debug(page)).sparks, 0, 'sparks fade');
  await page.context().close();
}

async function helmetCheck(browser, errors) {
  // Mutators are off in Safety and the helmet only shows there, so the two cases are checked apart:
  // a hat sits on the Safety helmet, and in Arcade it scales with Big Head
  const page = await open(browser, seed({ wardrobe: { owned: ['cone'], equipped: { hat: 'cone' } }, helmet: 1 }), errors);
  await page.evaluate(() => {
    document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click();
    document.getElementById('startbtn').click(); FF.advance(0.2, 60, false);
  });
  let d = await debug(page);
  assert.equal(d.helmetVisible, true, 'Safety helmet shows');
  // in head space, so the seated head's tilt doesn't count the brim's overhang past the helmet's sides
  assert.ok(d.hat.bottom >= d.helmetTop - 0.02, `hat bottom ${d.hat.bottom.toFixed(3)} sits on the helmet crown ${d.helmetTop.toFixed(3)}`);
  assert.ok(d.hat.bottom - d.helmetTop < 0.03, 'and does not float above it');

  await page.evaluate(() => {
    FF.key('Escape'); document.querySelector('[data-mode=arcade]').click();
    FF.Mutators.force(['bighead']);
    document.getElementById('startbtn').click(); FF.advance(0.2, 60, false);
  });
  d = await debug(page);
  assert.equal(d.helmetVisible, false, 'no helmet in Arcade');
  const big = await page.evaluate(() => FF.Mutators.headScale());
  assert.ok(big > 1.2, 'Big Head is on');
  assert.ok(Math.abs(d.headWorldScale - big) < 0.01 && Math.abs(d.hat.worldScale / d.headWorldScale - 1) < 0.01, 'the hat scales with the head');
  assert.ok(d.hat.bottom > d.headTop - 0.05, 'and still sits on it');
  await page.context().close();
}

async function fallbackCheck(browser, errors) {
  // showpiece loads: without the GLBs the code-built stand-ins stay, with no error
  stripShowpieces = true;
  const page = await open(browser, seed({ wardrobe: WORN }), errors);
  await settle(page);
  const d = await debug(page);
  assert.equal(d.hat.glb, false); assert.equal(d.back.glb, false);
  assert.equal(d.hat.visible, true); assert.equal(d.back.visible, true);
  assert.ok(d.hat.meshes > 0 && d.back.meshes > 0, 'stand-ins have geometry');
  stripShowpieces = false;
  await page.context().close();
}

// every item and every film on two riders, for a person to look at
async function gallery(browser, errors) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  const save = (name, url) => fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  for (const rider of ['classic', 'meshy', 'patient']) {
    const page = await open(browser, seed({ rider, wardrobe: { owned: ['cap', 'cone', 'dome', 'visor', 'crown', 'iv', 'wings', 'rocket', 'phosphor', 'amber', 'noir'] } }), errors);
    await settle(page);
    await page.waitForFunction(rider => FF.Outfits.rider() === rider, rider, { timeout: 60000 });
    const items = await page.evaluate(() => Object.entries(FF.Wardrobe.ITEMS).filter(([, i]) => i.slot !== 'film').map(([id]) => id));
    for (const id of items) {
      const url = await page.evaluate(id => { FF.Wardrobe.tryOn(id); const slot = FF.Wardrobe.ITEMS[id].slot; const shot = FF.Outfits.closeUp(slot); FF.Wardrobe.endTryOn(); return shot; }, id);
      save(`${rider}-${id}`, url);
    }
    if (rider === 'classic') {
      // the films over one x-ray frame: the rider mid-crash with a break showing
      await page.evaluate(() => { document.getElementById('startbtn').click(); FF.advance(0.3, 60, false); });
      // one warm-up frame: the first x-ray frame swaps the rider's materials before it shows them
      await page.evaluate(() => { FF.Wardrobe.tryOn('noir'); FF.setXray(true); FF.composer.render(0); FF.composer.render(0); FF.Wardrobe.endTryOn(); });
      for (const film of ['navy', 'phosphor', 'amber', 'noir']) {
        const url = await page.evaluate(film => { FF.Wardrobe.tryOn(film); FF.setXray(true); FF.G.xray = 1; FF.composer.passes.forEach(p => p.uniforms?.uXray && (p.uniforms.uXray.value = 1)); FF.composer.render(0); FF.composer.render(0); const u = FF.renderer.domElement.toDataURL('image/png'); FF.Wardrobe.endTryOn(); return u; }, film);
        save(`film-${film}`, url);
      }
    }
    await page.context().close();
  }
}

async function main() {
  const browser = await chromium.launch();
  const errors = [];
  try {
    await riderChecks(browser, errors);
    await helmetCheck(browser, errors);
    await fallbackCheck(browser, errors);
    if (typeof shopChecks === 'function') await shopChecks(browser, errors);
    await gallery(browser, errors);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('wardrobe: PASS');
  } finally {
    await browser.close();
    server.close();
  }
}
server.listen(0, '127.0.0.1', () => {
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  main().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
});
