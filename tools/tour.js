// Screenshot tour of every screen: node tools/tour.js desktop|phone [outdir]. Writes PNGs (default tools/tour-shots/) and prints console errors.
// Step the same offline simulation on both viewports. CSS and report animations keep their real clocks.
const { createRequire } = require('node:module');
const { chromium, devices } = createRequire(require.resolve('./tests/package.json'))('playwright');
const path = require('node:path'), fs = require('node:fs');
const out = path.resolve(process.argv[3] || path.join(__dirname, 'tour-shots')) + '/'; fs.mkdirSync(out, { recursive: true });
const which = process.argv[2] || 'desktop';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = which === 'phone'
    ? await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 })
    : await b.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [], warnings = [];
  page.on('pageerror', e => errors.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); else if (m.type() === 'warning') warnings.push(m.text()); });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'meshy', motion: false }));
    localStorage.setItem('ff-rank-v1', JSON.stringify({ xp: 980, trail: 'ember' }));
  });
  // FF_TOUR_URL tours a served copy instead, such as the web build in dist/
  await page.goto((process.env.FF_TOUR_URL ?? require('node:url').pathToFileURL(path.resolve(__dirname, '../index.html')).href) + '?nointro&balanceSeed=tour', { timeout: 180000 });
  await page.waitForFunction(() => window.FF, null, { timeout: 180000 });
  await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; });
  const P = which === 'phone' ? 'p-' : 'd-';
  const shot = async (name, wait = 300) => { await page.waitForTimeout(wait); await page.screenshot({ path: out + P + name + '.png', scale: 'css', timeout: 150000 }); };
  const toTitle = () => page.evaluate(() => { for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, true); } });
  await page.evaluate(() => FF.advance(0.5, 60, true));
  await shot('00-title', 800);
  await page.evaluate(() => window.scrollTo(0, 99999)); await page.evaluate(() => document.querySelector('#title .menu-content').scrollTo(0, 99999));
  await shot('01-title-bottom');

  const courses = which === 'phone' ? [['cart', 'plaza'], ['cart', 'carwash']] : [['cart', 'plaza'], ['cart', 'loading-dock'], ['cart', 'skatepark'], ['cart', 'garage'], ['cart', 'carwash'], ['wheelchair', 'ramp']];
  for (const [ride, course] of courses) {
    await toTitle();
    await page.evaluate(([ride, course]) => {
      document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-ride=${ride}]`).click();
      document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, true);
      document.getElementById('startbtn').click(); FF.advance(0.6, 60, true);
    }, [ride, course]);
    await shot(`${course}-0-ready`);
    await page.evaluate(() => { FF.key('Space'); FF.advance(0.5, 60, true); });
    await shot(`${course}-1-charge`);
    await page.evaluate(() => { FF.G.charge = 0.8; FF.key('Space', 'keyup'); FF.advance(0.6, 60, true); });
    await shot(`${course}-2-roll`);
    const r = await page.evaluate(() => {
      const cue = document.getElementById('huckCue');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 120, 120, false);
        const soon = cue.classList.contains('bail-soon') && !cue.hidden, open = !cue.hidden && !soon && !cue.classList.contains('bail-locked');
        if (open) { FF.advance(0.001, 60, true); return 'open'; }
      }
      return FF.G.state;
    });
    await shot(`${course}-3-cue`, 100);
    await page.evaluate(() => { FF.key('Space'); FF.advance(1 / 60, 60, true); });
    await shot(`${course}-4-locked`, 100);
    await page.evaluate(() => { FF.key('ArrowUp'); for (let i = 0; i < 60; i++) FF.advance(1 / 60, 60, false); FF.advance(1 / 60, 60, true); });
    await shot(`${course}-5-air`, 100);
    await page.evaluate(() => { for (let i = 0; i < 300 && FF.Aerial.airborne(); i++) FF.advance(1 / 60, 60, false); FF.key('ArrowUp', 'keyup'); FF.key('Space', 'keyup'); FF.advance(0.25, 60, true); });
    await shot(`${course}-6-impact`, 100);
    await page.evaluate(() => { FF.advance(1.5, 60, true); });
    await shot(`${course}-7-settle`, 100);
    await page.evaluate(() => { for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false); FF.advance(0.1, 30, true); });
    await shot(`${course}-8-report`, 3500);
    await page.evaluate(() => { const r = document.getElementById('report'); r.scrollTo(0, 99999); r.querySelector('.paper')?.scrollTo(0, 99999); });
    await shot(`${course}-9-report-bottom`, 400);
    console.log(course, r);
  }

  // Safety
  await toTitle();
  await page.evaluate(() => { document.querySelector('[data-mode=safety]').click(); document.querySelector('[data-ride=cart]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.2, 60, true); });
  await shot('s-0-title');
  await page.evaluate(() => { document.getElementById('startbtn').click(); FF.advance(0.6, 60, true); });
  await shot('s-1-ready');
  await page.evaluate(() => { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.6; FF.key('Space', 'keyup'); for (let i = 0; i < 600 && !(FF.G.state === 'ragdoll' && FF.Aerial.airborne()); i++) FF.advance(1 / 60, 60, false); FF.advance(0.3, 60, true); });
  await shot('s-2-air', 100);
  await page.evaluate(() => { let p = false; for (let i = 0; i < 600; i++) { FF.advance(1 / 60, 60, false); if (!p && FF.Aerial.airborne() && FF.Aerial.landIn() < 0.2) { FF.key('Space'); p = true; } if (p && !FF.Aerial.airborne()) break; } FF.advance(0.4, 60, true); });
  await shot('s-3-land', 100);
  await page.evaluate(() => { FF.key('Space', 'keyup'); FF.advance(2.2, 60, true); });
  await shot('s-4-judges', 100);
  if (which === 'phone') {
    const clear = await page.evaluate(() => {
      const cards = document.getElementById('judges');
      const top = cards.getBoundingClientRect().top;
      return !cards.hidden && ['safety-dashboard', 'feed'].every(id => document.getElementById(id).getBoundingClientRect().bottom <= top);
    });
    if (!clear) throw new Error('Judges must be visible below the Safety dashboard and injury feed');
  }
  await page.evaluate(() => { for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false); FF.advance(0.1, 30, true); });
  await shot('s-5-report', 3500);
  await page.evaluate(() => document.querySelector('#report .paper')?.scrollTo(0, 99999));
  await shot('s-6-report-bottom', 400);

  // Career
  await toTitle();
  await page.evaluate(() => { document.querySelector('[data-mode=career]').click(); FF.advance(0.2, 60, true); });
  await shot('c-0-board');
  // Pause + settings + controls
  await page.evaluate(() => { document.querySelector('[data-mode=arcade]').click(); document.getElementById('startbtn').click(); FF.advance(0.5, 60, true); FF.key('Escape'); FF.key('Escape', 'keyup'); FF.advance(0.1, 60, true); });
  await shot('x-0-pause');
  await page.evaluate(() => { document.getElementById('pm-settings').click(); });
  await shot('x-1-settings');
  await page.evaluate(() => { document.getElementById('settings-back').click(); document.getElementById('pm-controls').click(); });
  await shot('x-2-controls');
  await page.evaluate(() => { document.getElementById('help-back').click(); document.getElementById('exit-run').click(); FF.advance(0.2, 60, true); });
  await page.evaluate(() => { document.querySelector('[data-mode=safety]').click(); document.getElementById('gearbtn').click(); FF.advance(0.2, 60, true); });
  await shot('x-3-gear');
  console.log('WARNINGS', [...new Set(warnings)], 'ERRORS', [...new Set(errors)]);
  if (errors.length) process.exitCode = 1;
  await b.close();
})();
