const legacyMode = require('./legacy-modes.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
    const errors = [], outbound = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/^https?:/, route => {
      outbound.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      if (location.protocol !== 'file:') return;
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      const bronze = { medal: 'Bronze', burden: 5 };
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({
        plaza: bronze, 'loading-dock': bronze, skatepark: bronze, garage: bronze, carwash: bronze,
      }));
    });
    const file = path.resolve(process.env.FF_BUILD || path.join(__dirname, '../../index.html'));
    try {
      await page.goto(pathToFileURL(file).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => (window.FF && !FF.G.splash) || document.querySelector('#loading')?.textContent.includes('could not start'),
        null, { timeout: 120000 });
      if (!await page.evaluate(() => Boolean(window.FF))) throw new Error('Boot failed');
    } catch (cause) {
      const status = await page.locator('#loading').textContent({ timeout: 1500 }).catch(() => '');
      throw new Error('Game initialization failed: ' + [status.trim(), ...errors].join(' '), { cause });
    }

    const courses = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'mall', 'ramp'];
    const arcade = await page.evaluate(() => [...new Set([...document.querySelectorAll('.course[data-course]')].map(b => b.dataset.course))]);
    assert.ok(arcade.length >= 29);
    const cases = [];
    for (const mode of ['arcade', 'safety']) {
      for (const ride of ['cart', 'wheelchair']) {
        for (const course of mode === 'arcade' ? arcade : courses) {
          if (ride === 'wheelchair' || course !== 'ramp') cases.push({ mode, ride, course });
        }
      }
    }
    assert.equal(cases.length, 2 * (arcade.length + courses.length) - 2);
    await page.evaluate(() => { FF.manualFrames = true; });
    // The full venue sweep can cross midnight on CI. Keep the same calendar
    // date from the preview through the final Daily Shift launch.
    await page.clock.setFixedTime(new Date());
    const today = await page.evaluate(() => FF.Daily.plan());
    cases.push({ mode: 'arcade', ride: 'cart', course: today.course, daily: true });
    for (const scenario of cases) {
      if (scenario.mode === 'safety') await legacyMode(page, 'safety');
      const result = await page.evaluate(({ mode, ride, course, daily }) => {
        function click(selector) {
          const button = document.querySelector(selector);
          if (!button || !button.getClientRects().length || button.disabled || button.closest('[inert]')) {
            throw new Error('Unavailable action ' + selector);
          }
          button.click();
        }
        function expectState(state) {
          if (FF.G.state !== state) throw new Error('Expected ' + state + ', reached ' + FF.G.state);
        }
        expectState('title');
        if (mode === 'arcade') click('[data-mode="arcade"]');
        if (FF.mode !== mode) throw Error('Wrong game mode: ' + FF.mode);
        click('#ride-change');
        click('[data-ride="' + ride + '"]');
        if (daily) click('#daily-home #dailybtn');
        else {
          click('#venue-change');
          click('[data-course="' + course + '"]');
          click('#startbtn');
        }
        expectState('aim');
        if (FF.Tutorial.active || Boolean(FF.Daily.active) !== Boolean(daily)) throw new Error('Wrong activity');
        const report = document.querySelector('#report');
        const observer = new MutationObserver(() => {});
        observer.observe(report, { childList: true });
        FF.key('Space');
        FF.advance(0.05, 60, false);
        FF.G.charge = 0.75;
        FF.key('Space', 'keyup');
        expectState('rolling');
        FF.advance(1.6, 60, true);
        FF.key('Space');
        FF.advance(0.05, 60, false);
        FF.key('Space', 'keyup');
        for (let i = 0; i < 60 && FF.G.state !== 'report'; i++) FF.advance(0.5, 60, false);
        expectState('report');
        FF.advance(0.5, 60, true);
        const reports = observer.takeRecords().flatMap(record => [...record.addedNodes])
          .filter(node => node.classList?.contains('board')).length;
        observer.disconnect();
        const headline = report.querySelector('.totals .big').textContent;
        const result = {
          mode: FF.mode, ride: FF.Vehicles.current.id, course: FF.course.id, reports,
          score: FF.run.score, headline, title: report.querySelector('h2').textContent,
          condition: Math.max(0, 100 - 4 * FF.Safety.burden(FF.run)),
          daily: report.querySelectorAll('.daily-report').length,
          week: report.querySelectorAll('.daily-report .daily-week').length,
        };
        click('#coursesbtn');
        expectState('title');
        return result;
      }, scenario);
      assert.deepEqual([result.mode, result.ride, result.course], [scenario.mode, scenario.ride, scenario.course]);
      assert.equal(result.reports, 1);
      assert.ok(Number.isFinite(result.score));
      if (scenario.mode === 'safety') {
        assert.equal(result.title, 'SAFETY TRIAL RESULTS');
        assert.ok(Number.isFinite(result.condition) && result.condition >= 0 && result.condition <= 100);
        assert.equal(result.headline, result.condition + '%');
      } else {
        assert.equal(result.title, 'EMERGENCY DEPT. INTAKE');
        assert.match(result.headline, /^\d[\d,]*$/);
      }
      assert.deepEqual([result.daily, result.week], scenario.daily ? [1, 1] : [0, 0]);
      console.log('PASS', scenario.daily ? 'daily' : scenario.mode, scenario.ride, scenario.course, result.headline);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(outbound, []);
    console.log('PASS 48 base runs and Daily, offline, without browser errors or HTTP requests');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
