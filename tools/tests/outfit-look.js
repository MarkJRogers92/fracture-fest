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

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    await hats(browser, errors);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('outfit-look: PASS');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
