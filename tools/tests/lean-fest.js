const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const { chromium } = require('playwright');

const shotsDir = process.env.FF_LEAN_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const shot = async (p, name) => {
  if (!shotsDir) return;
  await p.screenshot({ path: resolve(shotsDir, name + '.png'), timeout: 120000 });
};

(async () => {
  const b = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    await p.goto(pathToFileURL(resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=lean-fest', { timeout: 180000 });
    await p.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    await p.evaluate(() => { FF.manualFrames = true; FF.advance(0.1, 60, true); });

    // 1. Title screen: 3 headline tabs + Party button, zero Safety/All-modes/promo clutter
    const titleAudit = await p.evaluate(() => {
      const visible = sel => [...document.querySelectorAll(sel)].filter(el => el.getClientRects().length > 0).map(el => el.textContent.trim().replace(/\s+/g, ' '));
      return {
        modeBtns: visible('#mode-picker button'),
        hasOverdrivePromo: Boolean(document.querySelector('#overdrivebtn')?.getClientRects().length),
        hasCompanyPromo: Boolean(document.querySelector('#company-feature')?.getClientRects().length),
        hasSavePromo: Boolean(document.querySelector('#save-feature')?.getClientRects().length),
        hasTonight: Boolean(document.querySelector('#tonight-pill')?.getClientRects().length),
        hasDailyHome: Boolean(document.querySelector('#daily-home #dailybtn')?.getClientRects().length),
        hasStuntBook: Boolean(document.querySelector('.venue-line #schoolbtn')?.getClientRects().length),
      };
    });
    console.log('titleAudit', titleAudit);
    assert.deepEqual(titleAudit.modeBtns, ['Crash Arcade', 'Overdrive', 'Career', 'Party']);
    assert.equal(titleAudit.hasOverdrivePromo, false);
    assert.equal(titleAudit.hasCompanyPromo, false);
    assert.equal(titleAudit.hasSavePromo, false);
    assert.equal(titleAudit.hasTonight, false);
    assert.equal(titleAudit.hasDailyHome, true);
    assert.equal(titleAudit.hasStuntBook, true);
    await shot(p, '01-title-desktop');

    // 2. Overdrive tab opens Overdrive modal directly
    await p.click('#tab-overdrive');
    await p.waitForSelector('#circuit[open]');
    assert.match(await p.textContent('#tour-name'), /Overdrive/);
    await p.click('#tour-back');

    // 3. Shop opens directly to Wardrobe with no Safety Gear tab
    await p.click('#gearbtn');
    await p.waitForSelector('.gear-shop[open]');
    assert.equal(await p.textContent('#gear-title'), 'Shop');
    assert.equal(await p.evaluate(() => document.querySelector('#gear-tab-safety').getClientRects().length), 0);
    assert.equal(await p.evaluate(() => document.querySelector('#gear-panel-safety').hidden), true);
    assert.equal(await p.evaluate(() => document.querySelector('#gear-panel-wardrobe').hidden), false);
    await p.click('.gear-close');

    // 4. Course picker categories & Chain Reaction
    await p.click('#venue-change');
    const cats = await p.evaluate(() => [...document.querySelectorAll('#course-cats button')].map(b => b.textContent.trim()));
    assert.deepEqual(cats, ['All', 'Classics', 'Road Trip', 'Chain Reaction']);
    await p.click('#course-cats [data-cat="roadtrip"]');
    const rtCount = await p.evaluate(() => [...document.querySelectorAll('#course-picker .course')].filter(b => b.getClientRects().length > 0).length);
    assert.equal(rtCount, 17);
    await p.click('#course-cats [data-cat="classic"]');
    const clCount = await p.evaluate(() => [...document.querySelectorAll('#course-picker .course')].filter(b => b.getClientRects().length > 0).length);
    assert.ok(clCount >= 10 && clCount <= 12, 'classic count ' + clCount);
    await p.click('#course-cats [data-cat="chain"]');
    const crCount = await p.evaluate(() => document.querySelectorAll('#chain-picker button').length);
    assert.equal(crCount, 6);
    await shot(p, '02-courses-chain-desktop');
    await p.click('#chain-picker [data-chain="scrapyard"]');
    await p.evaluate(() => FF.advance(0.1, 60, false));
    assert.equal(await p.evaluate(() => FF.course.id), 'scrapyard');
    assert.equal(await p.evaluate(() => FF.Mutators.has('chain')), true);
    assert.equal(await p.evaluate(() => Boolean(FF.run.demolition)), true);

    // Return to courses and verify chain mutator clears
    await p.keyboard.press('Escape');
    await p.click('#exit-run');
    assert.equal(await p.evaluate(() => FF.Mutators.has('chain')), false);

    // 5. Career board: zero Safety contracts, 9 new 2.19 Road Trip / Chain Reaction contracts
    await p.click('[data-mode="career"]');
    await p.waitForTimeout(150);
    const careerAudit = await p.evaluate(() => ({
      total: FF.Career.CONTRACTS.length,
      safety: FF.Career.CONTRACTS.filter(c => c.mode === 'safety').length,
      roadtrip: FF.Career.CONTRACTS.filter(c => ['splash', 'superstore', 'royal', 'wedding', 'cruise', 'lodge', 'scrapyard', 'museum', 'site'].includes(c.course)).length,
      chain: FF.Career.CONTRACTS.filter(c => c.mutators?.includes('chain')).length,
    }));
    console.log('careerAudit', careerAudit);
    assert.deepEqual(careerAudit, { total: 30, safety: 0, roadtrip: 9, chain: 3 });
    await p.evaluate(() => FF.advance(0.1, 60, true));
    await shot(p, '03-career-desktop');

    // Back to Arcade & pick Plaza
    await p.click('[data-mode="arcade"]');
    await p.click('#venue-change');
    await p.click('#course-cats [data-cat="all"]');
    await p.click('#course-picker [data-course="plaza"]');

    // 6. Unified Controls: Space + ArrowUp on orange triggers Superman without Shift
    await p.click('#startbtn');
    const bailResult = await p.evaluate(() => {
      const step = t => FF.advance(t, 60, false);
      step(0.25);
      FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.85; i++) step(1/60); FF.key('Space', 'keyup');
      let bailed = false;
      for (let i = 0; i < 360 && FF.G.state === 'rolling'; i++) {
        step(1/60);
        const cue = document.getElementById('huckCue');
        if (!bailed && !cue.hidden && !cue.classList.contains('bail-soon')) {
          bailed = true;
          FF.key('ArrowUp'); FF.key('Space'); step(1/60); FF.key('Space', 'keyup'); FF.key('ArrowUp', 'keyup');
        }
      }
      for (let i = 0; i < 20 && FF.G.state === 'rolling'; i++) step(1/60);
      return { huck: FF.run.huck, launch: FF.run.style?.launch, moves: FF.run.style?.moves };
    });
    console.log('bailResult', bailResult);
    assert.equal(bailResult.huck, true);
    assert.equal(bailResult.launch, 'dive');
    assert.ok(bailResult.moves.includes('dive'));

    // Finish run -> verify ER report has Next course and NO Rescue rider
    await p.evaluate(() => { for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1/30, 30, false); FF.advance(0.1, 30, true); });
    const reportAudit = await p.evaluate(() => ({
      hasNextCourse: Boolean(document.querySelector('#nextcoursebtn')),
      hasDoubleTake: Boolean(document.querySelector('#double-take')),
    }));
    console.log('reportAudit', reportAudit);
    assert.deepEqual(reportAudit, { hasNextCourse: true, hasDoubleTake: false });
    await shot(p, '04-report-desktop');
    await p.click('#nextcoursebtn');
    await p.evaluate(() => FF.advance(0.1, 60, false));
    assert.equal(await p.evaluate(() => FF.course.id), 'loading-dock');

    // 7. Phone layout check (390x844)
    await p.keyboard.press('Escape');
    await p.click('#exit-run');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => FF.advance(0.1, 60, true));
    await shot(p, '05-title-phone');

    assert.deepEqual(errs, []);
    console.log('PASS lean-fest');
  } finally {
    await b.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
