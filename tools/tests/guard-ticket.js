// Acceptance test for 1.56: the guard gets the last word.
// - Arcade, on every course with a guard (Civic Center Steps, Freight Yard, Skyline Parkade, Final Sale Mall): once
//   he has given up the chase and the rider has come to rest, he walks over ('walk'), blows his whistle ('whistle',
//   with a "TWEET!") and writes a ticket ('write', with a "CITED!"): a yellow slip lands on the rider and stays there.
// - He stops beside the rider (not on top of them, not far off), feet on the ground, facing them.
// - It all happens before the report, which waits for it a little (at most a second past its usual time), and a
//   key press still skips straight to the report.
// - The report has a SECURITY row with the course's citation and a $0 fine, worth +0 points.
// - The ticket is not in the replay, and a retry clears it and puts the guard back on watch.
// - No ticket and no SECURITY row on a course without a guard, nor in Safety Trials.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const LINES = { plaza: 'unauthorised cart use', 'loading-dock': 'joyriding company equipment', garage: 'parking violation', mall: 'running in the mall' };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic', motion: false }));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=guard-ticket';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => FF.Guard.load());
    await page.waitForFunction(() => FF.Guard.loaded, null, { timeout: 60000 });

    // launch, bail at the cue, then step until the report: what the guard did, and when
    const crash = (course, { skip = false } = {}) => page.evaluate(({ course, skip }) => {
      FF.manualFrames = true;
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.1, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.6, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.8; FF.key('Space', 'keyup');
      const cue = document.getElementById('huckCue');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 60, 60, false);
        if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); break; }
      }
      const g = FF.Guard.root.position, ground = (x, z) => FF.course.groundAt(x, z);
      const out = { tasks: [], tweet: false, cited: false, settleAt: null, reportAt: null, landedAt: null, skippedAt: null };
      for (let i = 0; i < 60 * 30 && FF.G.state !== 'report'; i++) {
        FF.advance(1 / 60, 60, false);
        const t = i / 60;
        if (out.tasks.at(-1) !== FF.Guard.task) out.tasks.push(FF.Guard.task);
        if (FF.Guard.task === 'whistle') out.tweet ||= FF.texts.some(x => x.life > 0 && x.s.visible && Math.hypot(x.s.position.x - g.x, x.s.position.z - g.z) < 1.5 && x.s.position.y > g.y + 1.5);
        if (FF.Guard.ticketed && out.landedAt === null) out.landedAt = t;
        if (FF.G.state === 'settle' && out.settleAt === null) out.settleAt = t;
        if (skip && FF.G.state === 'settle' && FF.G.endT > 0.4 && out.skippedAt === null) { out.skippedAt = t; FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); }
        if (FF.G.state === 'report') out.reportAt = t;
      }
      out.reportAt ??= FF.G.state === 'report' ? out.settleAt : null;
      const p = FF.RB.pelvis.translation();
      out.state = FF.G.state;
      out.gap = Math.hypot(g.x - p.x, g.z - p.z);
      out.feet = Math.abs(g.y - ground(g.x, g.z));
      const yaw = FF.Guard.root.rotation.y; out.facing = Math.cos(yaw - Math.atan2(p.x - g.x, p.z - g.z));
      const s = FF.Guard.ticket.getWorldPosition(new FF.THREE.Vector3());
      out.ticket = { visible: FF.Guard.ticket.visible, off: Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) };
      const row = document.querySelector('#report .row.citation');
      out.row = row ? { text: row.textContent, points: row.querySelector('.p')?.textContent } : null;
      out.heading = [...document.querySelectorAll('#report .inj h4')].map(h => h.textContent.toUpperCase());
      return out;
    }, { course, skip });

    for (const course of Object.keys(LINES)) {
      const run = await crash(course);
      console.log(course, JSON.stringify(run));
      assert.equal(run.state, 'report', `${course}: the run never reached the report`);
      const walk = run.tasks.indexOf('walk'), whistle = run.tasks.indexOf('whistle'), write = run.tasks.indexOf('write');
      assert.ok(walk >= 0 && whistle > walk && write > whistle, `${course}: the guard did not walk over, whistle and write in order (${run.tasks})`);
      assert.ok(run.tasks.indexOf('stomp') < walk, `${course}: the guard left the chase before giving up (${run.tasks})`);
      assert.ok(run.tweet, `${course}: no "TWEET!" over the guard at the whistle`);
      assert.ok(run.landedAt !== null && run.landedAt <= run.reportAt, `${course}: the ticket landed after the report came up (${run.landedAt} vs ${run.reportAt})`);
      assert.ok(run.reportAt - run.settleAt <= 1.8 + 1.0 + 0.05, `${course}: the report waited ${(run.reportAt - run.settleAt).toFixed(2)} s after the rider settled`);
      assert.ok(run.gap > 0.9 && run.gap < 2.6, `${course}: the guard stopped ${run.gap.toFixed(2)} m from the rider`);
      assert.ok(run.feet < 0.05, `${course}: the guard's feet are off the ground (${run.feet.toFixed(2)} m)`);
      assert.ok(run.facing > 0.7, `${course}: the guard is not facing the rider`);
      assert.ok(run.ticket.visible && run.ticket.off < 0.7, `${course}: the ticket is not on the rider (${JSON.stringify(run.ticket)})`);
      assert.ok(run.heading.includes('SECURITY'), `${course}: no SECURITY section on the report (${run.heading})`);
      assert.ok(run.row && run.row.text.toLowerCase().includes(LINES[course]) && /\$0/.test(run.row.text), `${course}: the citation row is wrong (${run.row?.text})`);
      assert.equal(run.row.points, '+0', `${course}: the citation scored points`);
    }

    // the ticket stays out of the replay, and a retry clears it and puts him back on watch
    const after = await page.evaluate(() => {
      const out = {};
      const replay = document.getElementById('replaybtn');
      if (replay) { replay.click(); FF.advance(0.5, 60, false); out.inReplay = FF.Guard.ticket.visible; document.getElementById('replaybtn')?.click(); FF.key('Escape'); FF.advance(0.2, 60, false); }
      FF.key('KeyR'); FF.advance(0.3, 60, false);
      out.retry = { visible: FF.Guard.ticket.visible, task: FF.Guard.task };
      return out;
    });
    console.log('after', JSON.stringify(after));
    if ('inReplay' in after) assert.equal(after.inReplay, false, 'the ticket shows in the replay');
    assert.deepEqual(after.retry, { visible: false, task: 'post' }, 'a retry did not clear the ticket');

    // a key press during the settle still goes straight to the report
    const skipped = await crash('plaza', { skip: true });
    console.log('skip', JSON.stringify({ skippedAt: skipped.skippedAt, reportAt: skipped.reportAt }));
    assert.ok(skipped.skippedAt !== null && skipped.reportAt - skipped.skippedAt < 0.1, 'a key press did not skip to the report while the guard was on his way');

    // no guard, no ticket: the skatepark, and Safety Trials on the plaza
    const skate = await crash('skatepark');
    console.log('skatepark', JSON.stringify({ tasks: skate.tasks, heading: skate.heading, ticket: skate.ticket }));
    assert.ok(!skate.heading.includes('SECURITY') && !skate.ticket.visible, 'a ticket on the skatepark, which has no guard');
    const safety = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); FF.advance(0.1, 60, false);
      return { visible: FF.Guard.visible, wanted: FF.Guard.wanted() };
    });
    assert.deepEqual(safety, { visible: false, wanted: false }, 'the guard is around in Safety Trials');
    assert.deepEqual(errors, []);
    console.log('guard-ticket: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
