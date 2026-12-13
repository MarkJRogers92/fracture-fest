// Acceptance test for 1.53: every course sounds like a place, and the mall's speakers talk.
// - Each of the nine courses has its own quiet background loop, playing from the title onwards; picking another
//   course swaps it.
// - On the mall, a moment after some of the speaker chimes, the PA reads out an announcement. It never repeats a line
//   until it has read them all, it is captioned like the rider's lines ("PA: ..."), the caption follows the Captions
//   setting, and the PA is silent on every other course.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, devices } = require('playwright');

const BEDS = [['cart', 'plaza', 'amb_plaza'], ['cart', 'loading-dock', 'amb_yard'], ['cart', 'skatepark', 'amb_skate'],
  ['cart', 'garage', 'amb_garage'], ['cart', 'carwash', 'amb_carwash'], ['wheelchair', 'ramp', 'amb_ramp'], ['cart', 'airport', 'amb_airport'], ['cart', 'bowling', 'amb_bowling'], ['cart', 'barn', 'amb_barn'], ['cart', 'mall', 'mall_amb']];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'))).href + '?nointro&balanceSeed=course-sounds');
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; FF.AU.init?.(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 51, null, { timeout: 60000 });

    const beds = await page.evaluate(BEDS => {
      document.querySelector('[data-mode=arcade]').click();
      return BEDS.map(([ride, course]) => {
        document.querySelector(`[data-ride="${ride}"]`).click(); document.querySelector(`[data-course="${course}"]`).click();
        FF.advance(0.5, 60, false);
        return [FF.course.id, FF.SFX.bedPlaying()];
      });
    }, BEDS);
    console.log(JSON.stringify(beds));
    BEDS.forEach(([, course, want], i) => {
      assert.equal(beds[i][0], course, `could not pick ${course}`);
      assert.equal(beds[i][1], want, `${course} plays "${beds[i][1]}" for its background loop`);
    });

    // the PA: step through two minutes on the mall, noting each chime, announcement and visible caption, and checking
    // that a caption never sits on the aim hint or the charge meter
    const listen = (target, run) => target.evaluate(run => {
      if (FF.G.state !== 'title') { for (let i = 0; i < 6 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); } }
      document.querySelector('[data-ride="cart"]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.2, 60, false);
      document.querySelector('[data-course="mall"]').click(); FF.advance(0.2, 60, false);
      if (run) { document.getElementById('startbtn').click(); FF.advance(0.5, 60, false); }
      FF.SFX.recent.length = 0; FF.SFX.clearCaption();
      const events = [], captions = [], clashes = [], states = new Set();
      const box = id => { const el = document.getElementById(id); if (!el || el.hidden || el.classList.contains('fade-out') || !el.textContent.trim() && id === 'hint') return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
      const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      let seen = 0;
      for (let t = 0; t < 125; t += 0.25) {
        FF.advance(0.25, 20, false); states.add(FF.G.state);
        for (; seen < FF.SFX.recent.length; seen++) {
          const n = FF.SFX.recent[seen];
          if (n === 'mall_chime' || n.startsWith('pa_')) events.push([n, +t.toFixed(2)]);
        }
        const el = document.getElementById('voice-caption'), cap = box('voice-caption');
        if (cap && el.textContent && captions.at(-1) !== el.textContent) {
          captions.push(el.textContent);
          for (const id of ['hint', 'meter']) if (hit(cap, box(id))) clashes.push(id);
        }
      }
      return { events, captions, clashes, states: [...states] };
    }, run);
    const check = (heard, where) => {
      const chimes = heard.events.filter(([n]) => n === 'mall_chime'), pas = heard.events.filter(([n]) => n.startsWith('pa_'));
      assert.ok(pas.length >= 2, `only ${pas.length} PA announcements in two minutes on the mall ${where}`);
      assert.ok(pas.length < chimes.length, `${pas.length} announcements for ${chimes.length} chimes ${where}: not every chime should talk`);
      assert.equal(new Set(pas.map(([n]) => n)).size, pas.length, `the PA repeated a line before reading the rest ${where}`);
      for (const [name, at] of pas) {
        const chime = chimes.filter(([, c]) => c <= at).at(-1);
        assert.ok(chime && at - chime[1] >= 1 && at - chime[1] <= 3, `${name} at ${at}s does not follow a chime by a moment (${chime?.[1]}) ${where}`);
      }
      return pas;
    };
    const title = await listen(page, false);
    console.log('title', JSON.stringify(title));
    check(title, 'on the title');
    assert.deepEqual(title.captions, [], 'a PA caption showed over the title menus');

    const run = await listen(page, true);
    console.log('run', JSON.stringify(run));
    assert.deepEqual(run.states, ['aim'], `the run left the aim state (${run.states})`);
    const pas = check(run, 'during a run');
    assert.equal(run.captions.length, pas.length, `captions ${JSON.stringify(run.captions)} for ${pas.length} announcements`);
    run.captions.forEach(c => assert.match(c, /^PA: \S.{10,}/, `caption "${c}" is not a PA line`));
    assert.deepEqual(run.clashes, [], 'a PA caption covered the aim hint or the meter');

    // captions off: the PA still talks, the caption stays hidden
    await page.evaluate(() => { const c = document.getElementById('captions'); c.checked = false; c.dispatchEvent(new Event('input')); });
    const off = await listen(page, true);
    assert.ok(off.events.some(([n]) => n.startsWith('pa_')), 'the PA went quiet with captions off');
    assert.deepEqual(off.captions, [], 'a PA caption showed with captions off');
    await page.evaluate(() => { const c = document.getElementById('captions'); c.checked = true; c.dispatchEvent(new Event('input')); });

    // the PA is the mall's: nothing on the plaza
    const plaza = await page.evaluate(() => {
      document.querySelector('[data-course="plaza"]').click(); FF.advance(0.5, 60, false);
      FF.SFX.recent.length = 0; FF.advance(125, 20, false);
      return FF.SFX.recent.filter(n => n.startsWith('pa_') || n === 'mall_chime');
    });
    assert.deepEqual(plaza, [], 'the mall PA spoke on the plaza');
    // Free the ten cached courses and the desktop WebGL context before loading the phone.
    const phoneURL = page.url();
    await page.close();

    // on a phone the longest line fits in a few lines and stays clear of the aim hint
    const phone = await browser.newContext({ ...devices['iPhone 13'] });
    const pp = await phone.newPage();
    pp.on('pageerror', error => errors.push(error.message));
    await pp.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    await pp.goto(phoneURL, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await pp.waitForFunction(() => window.FF, null, { polling: 100, timeout: 120000 });
    await pp.evaluate(() => { FF.manualFrames = true; FF.AU.init?.(); FF.SFX.load(); });
    await pp.waitForFunction(() => FF.SFX.loaded() >= 51, null, { timeout: 60000 });
    const ph = await listen(pp, true);
    console.log('phone', JSON.stringify(ph));
    assert.ok(ph.captions.length >= 2, 'no PA captions on the phone');
    assert.deepEqual(ph.clashes, [], 'on the phone a PA caption covered the aim hint or the meter');
    const lines = await pp.evaluate(() => {
      const el = document.getElementById('voice-caption');
      el.textContent = 'PA: Final sale, today only. Everything must go… including, apparently, that shopper.'; el.hidden = false;
      const cs = getComputedStyle(el), n = Math.round((el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / parseFloat(cs.lineHeight)); FF.SFX.clearCaption(); return n;
    });
    assert.ok(lines <= 3, `the longest PA line takes ${lines} lines on a phone`);
    await phone.close();

    assert.deepEqual(errors, []);
    console.log('course-sounds: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
