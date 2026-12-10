// Acceptance test for the web build (1.35): dist/ served over HTTP, as the artifact host serves it.
// - Every file in dist/ is a type the host serves (no .glb), and the page carries no embedded model or sound blocks.
// - The game boots from game.js, the rider, patient, medic, guard, attendant and all five fans load from glTF JSON
//   with JPEG textures, the physics engine arrives as rapier.wasm, and the sound effects as MP3 files.
// - The Wardrobe's crown and rocket pack load from their glTF JSON too (1.45). No model's buffer opens with the
//   magic number of an .ico image (00 00 01 00, an index list 0, 1, 2), which the artifact host's review rejects.
// - A Crash Arcade run plays to the report with no console errors or failed requests.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm' };

(async () => {
  const served = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  for (const file of walk(root)) assert.ok(types[path.extname(file)], `dist/ holds a file the host will not serve: ${path.relative(root, file)}`);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!/application\/octet-stream" id=/.test(html) && !html.includes('id="sfx-data"'), 'the web page still embeds assets');
  assert.ok(Buffer.byteLength(html) < 600 * 1024, `the web index.html is too large (${Buffer.byteLength(html)})`);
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
    for (const kind of ['game.js', 'rapier.wasm', 'models/rider.json', 'models/rider-0.jpg', 'models/fan-e-0.jpg', 'sfx/whoosh.mp3']) assert.ok(served.includes(kind), `${kind} was never requested`);
    assert.deepEqual(errors, []);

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
    console.log('PASS web-build');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
