// Acceptance test for the bail warning: on every Arcade course at full charge the "get ready" phase shows for
// at least 0.40 s before the perfect-bail window opens, the window stays open for at least 0.33 s, and a bail
// sent six frames after the window closes is reported as "Late by 0.xx s".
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
    url.search = '?nointro&balanceSeed=bail-window';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    const courses = await page.evaluate(() => [...new Set([...document.querySelectorAll('.course[data-course]')].map(b => b.dataset.course))]);
    assert.ok(courses.length >= 26);
    await page.evaluate(() => { FF.manualFrames = true; });
    const rows = [];
    const measure = (course, charge, tap) => page.evaluate(([course, charge, tap]) => {
        const toTitle = () => { for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); } };
        toTitle();
        document.querySelector('[data-mode=arcade]').click();
        FF.chooseRide(course === 'ramp' ? 'wheelchair' : 'cart');
        const pick = document.querySelector(`[data-course="${course}"]`);
        if (!pick || pick.hidden || pick.disabled) throw Error('Unavailable course ' + course);
        pick.click();
        if (FF.course.id !== course) throw Error('Failed to select ' + course);
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        let soon = 0, open = 0, frame = 0;
        for (; frame < 1500 && FF.G.state === 'rolling'; frame++) {
          FF.advance(1 / 60, 60, false);
          if (!cue.hidden && cue.classList.contains('bail-soon')) soon++;
          else if (!cue.hidden) open++;
          if (tap && open === 13) {
            tap = false;
            FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup');
          }
        }
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        return { course, charge, ready: +(soon / 60).toFixed(2), window: +(open / 60).toFixed(2), perfect: !!FF.run.huck };
      }, [course, charge, tap]);
    for (const course of courses) {
      for (const charge of [0.4, 0.7, 1]) rows.push(await measure(course, charge, false));
      assert.equal((await measure(course, 1, true)).perfect, true, course + ': pressing bail 0.2 s into the window');
    }
    console.table(rows);
    for (const row of rows) {
      assert.ok(row.ready >= 0.4, `${row.course} at ${row.charge}: ready phase ${row.ready} s`);
      assert.ok(row.window >= 0.33, `${row.course} at ${row.charge}: window ${row.window} s`);
    }
    const late = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 1; FF.key('Space', 'keyup');
      const cue = document.getElementById('huckCue');
      let open = false, closedAt = -1;
      for (let frame = 0; frame < 1500 && FF.G.state === 'rolling'; frame++) {
        FF.advance(1 / 60, 60, false);
        if (!cue.hidden && !cue.classList.contains('bail-soon')) open = true;
        else if (open && cue.hidden && closedAt < 0) closedAt = frame;
        if (closedAt >= 0 && frame === closedAt + 6) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); break; }
      }
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      return [...document.querySelectorAll('#report .trial-tip')].map(n => n.textContent).join(' | ');
    });
    console.log('late bail tip:', late);
    assert.match(late, /Late by 0\.\d\d s/);
    assert.deepEqual(errors, []);
    console.log('bail-window: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
