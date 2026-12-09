const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 800, height: 540 } });
  await p.addInitScript(() => localStorage.setItem('ff-settings-v1',
    JSON.stringify({ quality: 'performance', rider: 'classic', motion: true })));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(pathToFileURL(resolve(__dirname, '../../index.html')).href + '?tutorial&balanceSeed=tutorial-flow'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await p.evaluate(() => { FF.manualFrames = true; });
  const card = () => p.evaluate(() => { const c = document.getElementById('tutorial-card'); return c && !c.hidden ? c.querySelector('h3').textContent : '-'; });
  const st = () => p.evaluate(() => `${FF.G.state} ts=${FF.G.timeScale.toFixed(2)}`);
  // run the real frame loop via advance with tutorial update: Tutorial.update runs in frame(), so call it too
  const adv = (s) => p.evaluate(s => { for (let i = 0; i < s * 30; i++) { FF.Tutorial.update(1/30); FF.advance(1/30, 30, false); } }, s);
  const shot = async path => {
    await p.evaluate(() => FF.advance(0, 60, true));
    await p.screenshot({ timeout: 120000, path });
  };
  await p.click('#startbtn');
  console.log('1', await card(), await st());
  await p.evaluate(() => FF.key('Space')); await adv(0.7); await p.evaluate(() => FF.key('Space', 'keyup')); await adv(0.1);
  console.log('2', await card(), await st());
  for (let i = 0; i < 40 && (await card()) === '-'; i++) await adv(0.1);
  console.log('3', await card(), await st());
  await adv(0.4); console.log('3b', await card(), await st());
  await shot('tut-bail.png');
  await p.evaluate(() => FF.key('Space'));
  await adv(0.05);
  assert.notEqual(await card(), 'Bail now!', 'an accepted bail must dismiss the slow-motion input prompt');
  for (let i = 0; i < 60 && (await card()) !== 'Flip it'; i++) await adv(0.05);
  console.log('4', await card(), await st());
  assert.equal(await card(), 'Flip it');
  await adv(0.4); await shot('tut-flip.png');
  await p.evaluate(() => FF.key('ArrowUp')); await adv(0.2);
  console.log('5', await card(), await st());
  await p.evaluate(() => { FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup'); });
  for (let i = 0; i < 80 && (await p.evaluate(() => FF.G.state)) !== 'report'; i++) await adv(0.2);
  await p.evaluate(() => { for (let i = 0; i < 20; i++) FF.Tutorial.update(1/30); });
  console.log('6', await card(), await st());
  await p.waitForTimeout(500); await shot('tut-part2.png');
  await p.click('#tut-next');
  console.log('7', await card(), await st(), await p.evaluate(() => FF.mode));
  await p.evaluate(() => FF.key('Space')); await adv(0.5); await p.evaluate(() => FF.key('Space', 'keyup'));
  let seen = '';
  for (let i = 0; i < 450; i++) { await adv(0.05); const c = await card(); if (c !== '-' && c !== seen) { seen = c; console.log('  card', c, await st()); if (c === 'Brace!') { await shot('tut-brace.png'); await p.evaluate(() => FF.key('Space')); } } if (c === 'Certified reckless') break; }
  await p.evaluate(() => FF.key('Space', 'keyup'));
  console.log('8', await card(), await st(), await p.evaluate(() => localStorage.getItem('ff-tutorial-v1')));
  assert.equal(await p.evaluate(() => FF.mode), 'safety');
  assert.equal(await card(), 'Certified reckless');
  assert.equal(await p.evaluate(() => localStorage.getItem('ff-tutorial-v1')), 'done');
  assert.deepEqual(errs, []);
  await b.close();
})();
