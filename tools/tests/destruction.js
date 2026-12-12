// Real Rapier impacts. The fixture only places and launches the cart, never calls a damage routine.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic' })));
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'))).href + '?nointro&balanceSeed=wreckage', { timeout: 180000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 180000 });
    assert.ok(await page.evaluate(() => Boolean(FF.Destruction)), 'destruction is installed');
    const result = await page.evaluate(() => {
      FF.manualFrames = true;
      const click = id => document.getElementById(id).click();
      const step = seconds => FF.advance(seconds, 60, false);
      const frame = FF.scene.getObjectByName('cart-frame').geometry.attributes.position;
      const stock = frame.array.slice();
      const intact = () => frame.array.every((n, i) => n === stock[i]);
      const status = () => ({ whole: intact(), wrecks: FF.run.wrecks, ...FF.Destruction.info() });
      const target = kind => {
        const t = FF.Destruction.info().targets.find(p => p.kind === kind);
        if (!t) throw new Error('missing ' + kind);
        return t;
      };
      const start = () => { click('startbtn'); step(0.3); };
      const launch = (kind, speed, offset = 1.6) => {
        FF.key('Space'); step(1 / 60); FF.G.charge = 1; FF.key('Space', 'keyup'); step(0.3);
        const t = target(kind);
        FF.cart.setTranslation({ x: t.x, y: Math.max(0.01, t.y - 0.52), z: t.z - offset }, true);
        FF.cart.setLinvel({ x: 0, y: 0, z: speed }, true);
        step(0.45);
      };
      const finish = () => { for (let i = 0; i < 80 && FF.G.state !== 'report'; i++) step(0.5); };
      start();
      const aim = status();
      launch('bench', 1.1, 1.03);
      const gentle = status();
      FF.key('KeyR'); FF.key('KeyR', 'keyup'); step(0.3);
      launch('bench', 17);
      const hit = status();
      finish();
      const report = status();
      click('replaybtn');
      FF.Replay.seek(0);
      const before = status();
      FF.Replay.seek(FF.Replay.span[1]);
      const after = status();
      FF.Replay.seek(0); FF.Replay.close();
      const closed = status();
      click('againbtn'); step(0.3);
      const reset = status();
      return { aim, gentle, hit, report, before, after, closed, reset };
    });
    const { aim, gentle, hit, report, before, after, closed, reset } = result;
    const bench = s => s.targets.find(p => p.kind === 'bench');
    for (const s of [aim, gentle, reset]) {
      assert.ok(bench(s).visible && bench(s).solid && s.whole);
      assert.equal(s.wrecks, 0); assert.equal(s.count, 0);
    }
    assert.ok(!bench(hit).solid && !bench(hit).visible, 'a hard impact takes the bench out of play');
    assert.ok(hit.wrecks === 1 && hit.count >= 8 && hit.count <= hit.limit, 'one break and bounded fragments');
    assert.ok(report.damage > 0 && !report.whole, 'the cart frame buckled on impact');
    assert.ok(before.whole && bench(before).visible && !before.count, 'seeking before restores unbroken visuals');
    for (const s of [report, after, closed]) {
      assert.ok(!s.whole && !bench(s).visible, 'cart damage and break persist');
      assert.equal(s.count, hit.count);
    }
    assert.deepEqual(errors, []);
    console.log('destruction: PASS. Bench held on a nudge, shattered on impact, replayed and reset.', hit.count, 'pieces');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
