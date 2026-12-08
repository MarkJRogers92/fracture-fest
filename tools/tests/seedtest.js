const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '../..');
  const harness = fs.readFileSync(path.join(root, 'tools/balance-harness.js'), 'utf8');
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
    const requests = [], errors = [];
    page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol !== 'file:') return;
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic' }));
    });
    const url = pathToFileURL(path.join(root, 'index.html'));
    url.search = '?nointro&balanceSeed=fixture-A';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => !!window.FF, null, { timeout: 120000 });
    await page.evaluate('(async () => {' + harness + '})()');
    const sample = () => page.evaluate(() => {
      const result = runOnce(0.9, { course: 'carwash', perfectBail: true });
      return { finished: result.finished, score: result.score, injuries: FF.run.injuries.map(i => [i.key, i.tier]),
        surfaces: result.surfaces, position: result.end };
    });
    const first = await sample();
    assert.equal(first.finished, true);
    assert.ok(first.injuries.length);
    await page.evaluate(() => { for (let i = 0; i < 1000; i++) Math.random(); });
    assert.deepEqual(await sample(), first);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('Same-seed offline runs matched:', first.score, 'points,', first.injuries.length, 'diagnoses');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
