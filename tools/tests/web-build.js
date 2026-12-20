// Acceptance test for the web build (1.35): dist/ served over HTTP, as the artifact host serves it.
// - Every file in dist/ is a type the host serves (no .glb), and the page carries no embedded model or sound blocks.
// - The game boots from game.js, the rider, patient, medic, guard, attendant and all five fans load from glTF JSON
//   with JPEG textures, the physics engine arrives as rapier.wasm, and the sound effects as MP3 files.
// - The Wardrobe's crown and rocket pack load from their glTF JSON too (1.45). No model's buffer opens with the
//   magic number of an .ico image (00 00 01 00, an index list 0, 1, 2), which the artifact host's review rejects.
// - No model texture is over 256 KB (1.56: the rider's went from a 2048 px, 658 KB JPEG to 1024 px, 222 KB, which
//   looks the same on screen; the title close-up is the largest the rider ever appears).
// - A Crash Arcade run plays to the report with no console errors or failed requests.
// - The original reads, named rider lines and launch reactions ship as voice/<key>.mp3. The report fetches only the one line it voices,
//   and plays it (Regular banter voices the first report).
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };

(async () => {
  const served = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  for (const file of walk(root)) assert.ok(types[path.extname(file)], `dist/ holds a file the host will not serve: ${path.relative(root, file)}`);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const gameURL = `game.js?v=${require('../../package.json').version}`;
  assert.ok(html.includes(`<link rel="modulepreload" href="${gameURL}">`));
  assert.ok(html.includes(`<script type="module" src="${gameURL}"></script>`));
  assert.ok(!/application\/octet-stream" id=/.test(html) && !html.includes('id="sfx-data"'), 'the web page still embeds assets');
  assert.ok(Buffer.byteLength(html) < 600 * 1024, `the web index.html is too large (${Buffer.byteLength(html)})`);
  for (const file of walk(path.join(root, 'models')).filter(f => /\.(jpg|png)$/.test(f))) {
    const size = fs.statSync(file).size;
    assert.ok(size <= 256 * 1024, `${path.basename(file)} is ${Math.round(size / 1024)} KB: model textures stay at or under 256 KB`);
  }
  for (const file of walk(path.join(root, 'models')).filter(f => f.endsWith('.json'))) {
    for (const buffer of JSON.parse(fs.readFileSync(file, 'utf8')).buffers ?? []) {
      const head = Buffer.from(buffer.uri.slice(buffer.uri.indexOf(',') + 1, buffer.uri.indexOf(',') + 9), 'base64');
      assert.ok(!(head[0] === 0 && head[1] === 0 && (head[2] === 1 || head[2] === 2) && head[3] === 0), `${path.basename(file)}'s buffer starts like an .ico or .cur image`);
    }
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    served.push(path.relative(root, file));
    // the artifact host's content rules, copied from the live viewer (frame-ancestors left out: the test page is not framed).
    // Note connect-src: fetch may reach the page's own files and blob: URLs, never data: URLs.
    const csp = { 'content-security-policy': [
      "default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob:", "font-src 'self' data: blob: https://fonts.gstatic.com", "media-src 'self' data: blob:",
      "connect-src 'self' blob: https://fonts.googleapis.com https://fonts.gstatic.com", "worker-src 'self' blob:", "form-action 'self'",
      "frame-src 'self' blob: data:", "object-src 'none'", "base-uri 'self'",
      'sandbox allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups'].join('; ') };
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', ...(file.endsWith('.html') ? csp : {}) });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('requestfailed', req => errors.push('request failed: ' + req.url()));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      localStorage.setItem('ff-rank-v1', JSON.stringify({ xp: 6000, trail: 'classic' }));
      localStorage.setItem('ff-wardrobe-v1', JSON.stringify({ owned: ['crown', 'rocket'], equipped: { hat: 'crown', back: 'rocket' } }));
    });
    await page.goto(`http://127.0.0.1:${port}/?nointro&balanceSeed=web-build`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    // The web build serves separate WebP portraits. Match the lineup to the files
    // and make sure the selected portrait decodes without opening the lineup.
    const portraits = await page.evaluate(async () => {
      const title = document.querySelector('#rider-change img');
      await title.decode();
      return {width:title.naturalWidth, src:title.getAttribute('src'),
        cards:Array.from(document.querySelectorAll('#cast-grid img'), img=>img.getAttribute('src')).sort()};
    });
    assert.ok(portraits.width > 0 && portraits.src === 'portraits/classic.webp');
    assert.equal(portraits.cards.length, 9);
    assert.deepEqual(portraits.cards, fs.readdirSync(path.join(root,'portraits')).map(f=>'portraits/'+f).sort());
    const loads = await page.evaluate(async () => {
      FF.manualFrames = true;
      const rider = await FF.MeshyRider.use('meshy'), patient = await FF.MeshyRider.load('patient');
      FF.MeshyRider.use('meshy');
      const medic = await FF.Medic.load(), guard = await FF.Guard.load(), attendant = await FF.Attendant.load();
      await FF.Fans.load();
      await FF.Outfits.ready();
      const outfit = FF.Outfits.debug();
      return { rider, patient, medic: !!medic, guard: FF.Guard.loaded, attendant: FF.Attendant.loaded, fans: FF.Fans.count, has: FF.MeshyRider.has('patient'), crown: outfit.hat?.glb, rocket: outfit.back?.glb };
    });
    console.log('models', JSON.stringify(loads));
    assert.deepEqual(loads, { rider: true, patient: true, medic: true, guard: true, attendant: true, fans: 5, has: true, crown: true, rocket: true });
    // sounds start with the audio context: a click unlocks it
    await page.mouse.click(5, 5);
    await page.evaluate(() => { FF.AU.init?.(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 24, null, { timeout: 60000 });
    const run = await page.evaluate(() => {
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(0.4, 60, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      return { state: FF.G.state, sounds: FF.SFX.loaded() };
    });
    console.log('run', JSON.stringify(run));
    assert.equal(run.state, 'report');
    const voiceFiles = new Set(fs.readdirSync(path.join(root, 'voice')).map(f => f.slice(0, -4)));
    assert.equal(voiceFiles.size, 392, 'the web build contains 260 original recordings, 108 cast lines and 24 launch reactions');
    const { banterKey } = await import('../../src/modules/banter.mjs');
    const { riderLines, riderLaunches } = await import('../../src/modules/rider-lines.mjs');
    const castKeys = Object.values(riderLines).flatMap(bank => Object.values(bank).flat()).map(banterKey);
    assert.equal(castKeys.length, 108);
    assert.ok(Object.values(riderLaunches).flat().every(c => voiceFiles.has(c.key)));
    assert.ok(castKeys.every(key => voiceFiles.has(key)), 'the web build includes a file for every rider line');
    assert.deepEqual(await page.evaluate(() => window.__ffFiles.voice.slice().sort()), [...voiceFiles].sort());
    await page.waitForFunction(() => FF.Banter.voiced.length === 1, null, { timeout: 10000 });
    const voicedKey = await page.evaluate(() => FF.Banter.voiced[0]);
    assert.deepEqual(served.filter(f => f.startsWith('voice/')), [`voice/${voicedKey}.mp3`], 'the report fetches only the line it voices');
    for (const kind of ['game.js', 'rapier.wasm', 'models/rider.json', 'models/rider-0.jpg', 'models/fan-e-0.jpg', 'sfx/whoosh.mp3', 'sfx/cast_reactions.mp3']) assert.ok(served.includes(kind), `${kind} was never requested`);
    assert.deepEqual(errors, []);

    // Each scenario owns a separate WebGL context. Stop the previous scene before
    // starting another so its render loop cannot starve the test that follows.
    await page.close();

    // 1.47: a save that owns neither showpiece never downloads them; trying the crown on fetches the crown only
    served.length = 0;
    const clean = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    clean.on('pageerror', error => errors.push(error.message));
    clean.on('requestfailed', req => errors.push('request failed: ' + req.url()));
    await clean.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    await clean.goto(`http://127.0.0.1:${port}/?nointro`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await clean.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 120000 });
    await clean.evaluate(() => FF.Outfits.ready());
    await clean.waitForTimeout(1500);
    assert.ok(served.includes('models/rider.json'), 'the clean page loaded its rider');
    assert.ok(!served.some(f => /^models\/(crown|rocket-pack)/.test(f)), `a clean save downloads no showpiece (${served.filter(f => f.startsWith('models/')).join(', ')})`);
    const tried = await clean.evaluate(async () => { FF.Wardrobe.tryOn('crown'); await new Promise(r => setTimeout(r, 50)); await FF.Outfits.ready(); return FF.Outfits.debug().hat?.glb ?? false; });
    assert.equal(tried, true, 'trying the crown on loads its model');
    assert.ok(served.includes('models/crown.json'), 'trying the crown on fetches crown.json');
    assert.ok(!served.includes('models/rocket-pack.json'), 'and not the rocket pack');
    assert.deepEqual(errors, []);

    await clean.close();

    // 1.48: the medic, guard and attendant download only on the stages they stand on, and one that arrives mid-run
    // stays hidden until the next title or aim (no pop-in)
    const lazy = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const requests = [];
    lazy.on('request', req => requests.push(new URL(req.url()).pathname));
    lazy.on('pageerror', error => errors.push(error.message));
    lazy.on('requestfailed', req => errors.push('request failed: ' + req.url()));
    let attendantAsked = 0;
    await lazy.route('**/models/attendant.json', async route => { attendantAsked = Date.now(); await new Promise(r => setTimeout(r, 4000)); await route.continue(); });
    await lazy.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 }, skatepark: { medal: 'Gold', burden: 0 }, garage: { medal: 'Gold', burden: 0 } }));
    });
    await lazy.goto(`http://127.0.0.1:${port}/?nointro&balanceSeed=web-lazy`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await lazy.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 120000 });
    await lazy.waitForTimeout(8000);
    console.log('title models', requests.filter(u => u.includes('/models/')).join(' '));
    assert.equal(await lazy.evaluate(() => FF.course.id), 'plaza');
    assert.ok(requests.some(u => /models\/guard\.json/.test(u)), 'the guard loads on plaza');
    assert.ok(!requests.some(u => /models\/(medic|attendant)/.test(u)), 'medic and attendant wait');
    // plaza Safety has a crash mat: the medic comes
    await lazy.evaluate(() => { document.querySelector('[data-mode=safety]').click(); document.querySelector('[data-course="plaza"]').click(); });
    await lazy.waitForFunction(() => FF.Medic.loaded, null, { timeout: 60000 });
    assert.ok(requests.some(u => /models\/medic\.json/.test(u)), 'Safety on plaza loads the medic');
    assert.ok(!requests.some(u => /models\/attendant/.test(u)), 'the attendant still waits');
    // the car wash: its attendant is asked for, held back 4 s, and the run is already under way when he arrives
    await lazy.evaluate(() => {
      FF.manualFrames = true;
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="carwash"]').click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.2, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup'); FF.advance(0.2, 60, false);
    });
    assert.ok(requests.some(u => /models\/attendant\.json/.test(u)), 'the car wash loads its attendant');
    let mid = null;
    for (let i = 0; i < 200; i++) {
      const s = await lazy.evaluate(() => { FF.advance(1 / 60, 60, false); return { state: FF.G.state, loaded: FF.Attendant.loaded, visible: FF.Attendant.visible }; });
      assert.ok(s.state === 'rolling' || s.state === 'ragdoll', `the run is still going while the attendant loads (${s.state})`);
      assert.equal(s.visible, false, `the attendant does not pop in mid-run (${s.state}, loaded ${s.loaded})`);
      if (s.loaded) { mid = mid ?? i; if (i - mid > 20) break; }
      await lazy.waitForTimeout(100);
    }
    assert.ok(mid !== null && Date.now() - attendantAsked >= 4000, 'the attendant arrived during the run');
    const back = await lazy.evaluate(() => {
      for (let i = 0; i < 2400 && !['settle', 'report'].includes(FF.G.state); i++) FF.advance(1 / 30, 30, false);
      const after = FF.Attendant.visible;
      FF.key('KeyR'); FF.advance(1 / 60, 60, false); FF.key('KeyR', 'keyup');
      for (let i = 0; i < 30 && FF.G.state !== 'aim'; i++) FF.advance(1 / 30, 30, false);
      return { after, state: FF.G.state, visible: FF.Attendant.visible };
    });
    console.log('attendant', JSON.stringify(back));
    assert.equal(back.after, false, 'he stays hidden for the rest of that run');
    assert.equal(back.state, 'aim');
    assert.equal(back.visible, true, 'back at aim, the attendant shows');
    assert.deepEqual(errors, []);
    console.log('PASS web-build');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
