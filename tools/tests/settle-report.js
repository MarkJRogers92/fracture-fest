const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=settle-test';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    const result = await page.evaluate(() => {
      document.getElementById('startbtn').click();
      FF.key('Space'); FF.G.charge = 0.9; FF.key('Space', 'keyup');
      const stats = () => [FF.run.score, FF.run.injuries.length, FF.G.furthestZ];
      for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
      if (FF.G.state !== 'settle') throw new Error('Missing settle');
      const before = stats();
      FF.advance(0.5, 60, false);
      const after = stats();
      FF.key('Space'); FF.advance(1 / 60, 60, false);
      const report = FF.G.state;
      const big = document.querySelector('#report .totals .big');
      const score = big.textContent;
      document.getElementById('replaybtn').click();
      document.getElementById('replay-back').click();
      return { before, after, report, score, restored: big.textContent, stamps: document.querySelectorAll('#report .rstamp').length };
    });
    assert.deepEqual(result.before, result.after);
    assert.equal(result.report, 'report');
    assert.equal(result.restored, result.score);
    assert.equal(result.stamps, 1);
    assert.deepEqual(errors, []);
    console.log('PASS settle statistics, early skip and completed report after replay');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
