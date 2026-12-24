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
  await p.goto(pathToFileURL(resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=career-flow'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await p.evaluate(() => { FF.manualFrames = true; });
  await p.click('[data-mode="career"]'); await p.waitForTimeout(400);
  await p.screenshot({ timeout: 120000, path: 'ca-0-board.png' });
  const play = (charge, bail) => p.evaluate(([charge, bail]) => {
    FF.advance(0.2, 30, false);
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < charge; i++) FF.advance(1/30, 30, false); FF.key('Space', 'keyup');
    for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) { FF.advance(1/30, 30, false); if (bail && !document.getElementById('huckCue').hidden && !document.getElementById('huckCue').classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1/30, 30, false); FF.key('Space', 'keyup'); } }
    for (let i = 0; i < 900 && FF.G.state !== 'report'; i++) FF.advance(1/30, 30, false);
    FF.advance(0.1, 30, true);
    return [FF.mode, FF.course.id, document.getElementById('hud-course').textContent, FF.Career.stars()];
  }, [charge, bail]);
  await p.click('#startbtn');
  console.log('run1', JSON.stringify(await play(0.95, true)));
  await p.waitForTimeout(2500); await p.screenshot({ timeout: 120000, path: 'ca-1-report.png' });
  console.log('next btn', await p.textContent('#career-next').catch(() => 'none'));
  await p.click('#career-next');
  console.log('run2 setup', await p.evaluate(() => [FF.mode, FF.course.id, FF.Career.active?.id]));
  assert.equal(await p.evaluate(() => FF.mode), 'arcade');
  assert.equal(await p.evaluate(() => FF.course.id), 'splash');
  console.log('run2', JSON.stringify(await play(0.75, true)));
  await p.waitForTimeout(2500); await p.screenshot({ timeout: 120000, path: 'ca-2-splash.png' });
  await p.click('#career-back'); await p.waitForTimeout(400);
  const back = await p.evaluate(() => [FF.G.state, FF.Career.viewing, FF.Career.active, !document.getElementById('career-board').hidden, JSON.parse(localStorage.getItem('ff-career-v1'))]);
  console.log('back', back);
  // Preserve the earned first-run save, then boot a completed Chapter 1 fixture.
  const chapterOne = await p.evaluate(() => FF.Career.CONTRACTS.filter(c => c.ch === 1).map(c => c.id));
  // Build the fixture from the save read above: a reload straight after the
  // write can start before the old page's storage commit lands.
  assert.ok(back[4]?.stars, 'Missing Career progress before reload');
  await p.addInitScript(([save, ids]) => {
    for (const id of ids) { save.stars[id] = 3; save.goalMasks[id] = 7; }
    localStorage.setItem('ff-career-v1', JSON.stringify(save));
  }, [back[4], chapterOne]);
  await p.reload(); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  assert.equal(await p.evaluate(() => { FF.manualFrames = true; return FF.Career.stars(); }), 3 * chapterOne.length);
  await p.click('[data-mode="career"]'); await p.waitForTimeout(300);
  await p.click('[data-contract="moonlighting"]'); await p.waitForTimeout(300);
  await p.screenshot({ timeout: 120000, path: 'ca-3-ch2.png' });
  await p.click('#startbtn');
  console.log('moon', await p.evaluate(() => [FF.mode, FF.course.id, FF.Mutators.active(), document.getElementById('hud-course').textContent]));
  await play(0.9, true);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('after leave', await p.evaluate(() => [FF.Mutators.active(), FF.Career.active]));
  await p.click('[data-mode="arcade"]'); await p.waitForTimeout(200);
  console.log('arcade view', await p.evaluate(() => [FF.Career.viewing, document.getElementById('career-board').hidden, document.getElementById('course-picker').hidden]));
  assert.deepEqual(errs, []);
  await b.close();
})();
