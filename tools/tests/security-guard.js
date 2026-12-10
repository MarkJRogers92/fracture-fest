// Acceptance test for 1.25: the security guard by the start deck.
// - Arcade, on the plaza, Freight Yard and Skyline Parkade: he stands beside the start deck, off the cart's line,
//   on the deck's ground, and turns to face the cart while you aim.
// - Launching sets him off: the shout (with a "HEY!"), then the chase. He never leaves the deck (never drops below
//   it), gives up within a few seconds with a stomp, and then watches the rider.
// - 1.26: the chase shows in a security-camera feed in the corner for a few seconds after the shout, then goes.
// - 1.42: the feed steps aside while the x-ray hit is on.
// - A retry puts him back on watch. He is not there in Safety Trials, nor on a course without a spot.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic', motion: false }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=security-guard';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => FF.Guard.load());
    await page.waitForFunction(() => FF.Guard.loaded, null, { timeout: 60000 });

    for (const course of ['plaza', 'loading-dock', 'garage']) {
      const run = await page.evaluate(course => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.1, 60, false);
        const g = FF.Guard.root.position, s = FF.course.start;
        const out = { visible: FF.Guard.visible, task: FF.Guard.task, deckY: g.y, startY: s.y, side: Math.abs(g.x - s.x), ahead: g.z - s.z };
        document.getElementById('startbtn').click(); FF.advance(0.6, 60, false);
        const c = FF.cart.translation(), yaw = FF.Guard.root.rotation.y;
        out.facing = Math.cos(yaw - Math.atan2(c.x - g.x, c.z - g.z));
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup');
        const tasks = [], clips = new Set(); let minY = Infinity, hey = false, stompAt = null, feedFrom = null, feedTo = null, feedShown = true, xrayClear = true;
        for (let i = 0; i < 600; i++) {
          FF.advance(1 / 60, 60, false);
          if (tasks.at(-1) !== FF.Guard.task) tasks.push(FF.Guard.task);
          clips.add(FF.Guard.playing); minY = Math.min(minY, g.y);
          hey ||= FF.texts.some(t => t.life > 0 && t.s.visible && Math.hypot(t.s.position.x - g.x, t.s.position.z - g.z) < 1.2 && t.s.position.y > g.y + 1.6);   // the comic word over his head
          if (stompAt === null && FF.Guard.task === 'stomp') stompAt = i / 60;
          if (FF.Guard.feeding) { feedFrom ??= i / 60; feedTo = i / 60; if (i % 15 === 0) { FF.Guard.drawFeed(); const shown = document.getElementById('cctv')?.classList.contains('on'); if (FF.G.xray > 0.05) { if (shown) xrayClear = false; } else if (!shown) feedShown = false; } }
        }
        out.tasks = tasks; out.clips = [...clips]; out.drop = out.deckY - minY; out.hey = hey; out.stompAt = stompAt; FF.Guard.drawFeed(); out.feed = { from: feedFrom, to: feedTo, shown: feedShown, xrayClear, after: FF.Guard.feeding || document.getElementById('cctv').classList.contains('on') };
        FF.key('KeyR'); FF.advance(0.3, 60, false);
        out.back = { task: FF.Guard.task };
        return out;
      }, course);
      console.log(course, JSON.stringify(run));
      assert.ok(run.visible, `${course}: the guard is not there in Arcade`);
      assert.equal(run.task, 'post');
      assert.ok(Math.abs(run.deckY - run.startY) < 0.35, `${course}: the guard is not standing on the deck (${run.deckY.toFixed(2)} vs ${run.startY.toFixed(2)})`);
      assert.ok(run.side > 1.6, `${course}: the guard stands in the cart's line (${run.side.toFixed(2)} m off)`);
      assert.ok(run.facing > 0.8, `${course}: the guard is not facing the cart while you aim`);
      assert.deepEqual(run.tasks.slice(0, 3), ['shout', 'chase', 'stomp'], `${course}: the chase did not run in order (${run.tasks})`);
      assert.ok(run.clips.includes('run') && run.clips.includes('shout') && run.clips.includes('stomp'), `${course}: a clip did not play (${run.clips})`);
      assert.ok(run.hey, `${course}: no "HEY!" on launch`);
      assert.ok(run.drop < 0.05, `${course}: the guard ran off the deck (dropped ${run.drop.toFixed(2)} m)`);
      assert.ok(run.stompAt !== null && run.stompAt < 4.5, `${course}: the guard never gave up the chase`);
      assert.ok(run.feed.from !== null && run.feed.from < 0.5, `${course}: no security-camera feed at the shout`);
      assert.ok(run.feed.to - run.feed.from > 2 && run.feed.to - run.feed.from < 4.5, `${course}: the camera feed ran ${(run.feed.to - run.feed.from).toFixed(1)} s`);
      assert.ok(run.feed.shown, `${course}: the camera feed was not on screen while it ran`);
      assert.ok(run.feed.xrayClear, `${course}: the camera feed stayed over the x-ray hit`);
      assert.equal(run.feed.after, false, `${course}: the camera feed stayed up`);
      assert.equal(run.back.task, 'post', `${course}: a retry did not put the guard back on watch`);
    }

    // not in Safety Trials, and not on a course without a spot
    const away = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="skatepark"]').click(); FF.advance(0.1, 60, false);
      const skatepark = FF.Guard.visible;
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      return { skatepark, safety: FF.Guard.visible, mode: FF.mode };
    });
    console.log('away', JSON.stringify(away));
    assert.equal(away.skatepark, false, 'the guard shows on the skatepark');
    assert.equal(away.safety, false, `the guard shows in Safety Trials (${away.mode})`);
    assert.deepEqual(errors, []);
    console.log('security-guard: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
