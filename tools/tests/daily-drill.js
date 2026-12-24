// Acceptance test for 1.21: the Daily Drill in Safety Trials.
// - The plan comes from the date: the same date always gives the same stage, mat lane, wind and target.
// - The Safety title screen shows today's drill card. Starting it picks the drill's stage, labels the HUD, and lays
//   the mat in the drill's lane; a retry keeps the mat in exactly the same spot.
// - The report shows a drill score and saves today's best. Leaving for the course picker ends the drill.
// - Starting the Safety lesson from a paused drill must also end it.
const legacyMode = require('./legacy-modes.cjs');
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
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 }, skatepark: { medal: 'Gold', burden: 0 }, garage: { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(process.env.FF_BUILD || path.join(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=daily-drill';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    const plans = await page.evaluate(() => {
      const a = FF.Drill.plan('2026-12-09'), b = FF.Drill.plan('2026-12-09');
      const days = Array.from({ length: 60 }, (_, i) => FF.Drill.plan(`2027-01-${String(i % 28 + 1).padStart(2, '0')}`.replace('-01-', `-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-`)));
      return { same: JSON.stringify(a) === JSON.stringify(b), stages: [...new Set(days.map(p => p.stage))].sort(), lanes: [...new Set(days.map(p => p.lane))].sort(), windy: days.filter(p => p.wind).length };
    });
    console.log('plans', JSON.stringify(plans));
    assert.ok(plans.same, 'the same date gave two different drills');
    assert.deepEqual(plans.stages, ['carwash', 'loading-dock', 'plaza']);
    assert.deepEqual(plans.lanes, [-1, 0, 1]);
    assert.ok(plans.windy > 10 && plans.windy < 50, `wind on ${plans.windy} of 60 days`);

    await legacyMode(page, 'safety');
    await legacyMode(page, 'drill');
    const run = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      FF.advance(0.05, 60, false);
      const plan = FF.Drill.plan(), card = document.querySelector('.daily-shift.drill')?.innerText ?? '';
      document.getElementById('drillbtn').click(); FF.advance(0.3, 60, false);
      const mat = { ...FF.SafetyMat.current }, hud = document.getElementById('hud-course').textContent, course = FF.course.id;
      const hint = document.getElementById('hint').innerText, wallet0 = FF.Gear.balance();
      FF.advance(1.0, 60, false);
      const wind = { current: FF.Wind.current(), shown: FF.Wind.shown, hud: document.getElementById('iron-hud').hidden ? '' : document.getElementById('iron-hud').innerText };
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.4; FF.key('Space', 'keyup');
      let pressed = false;
      for (let i = 0; i < 2400 && ['rolling', 'ragdoll'].includes(FF.G.state); i++) {
        FF.advance(1 / 60, 60, false);
        if (!pressed && FF.G.state === 'ragdoll' && FF.Aerial.airborne() && FF.Aerial.landIn() < 0.22) { FF.key('Space'); pressed = true; }
      }
      FF.key('Space', 'keyup');
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      const wallet1 = FF.Gear.balance();
      const report = document.querySelector('#report .drill-card')?.innerText ?? '', nextTrial = !!document.getElementById('nextstage');
      const saved = JSON.parse(localStorage.getItem('ff-drill-v1') || '{}');
      FF.key('KeyR'); FF.advance(0.3, 60, false);
      const again = { ...FF.SafetyMat.current }, hudAgain = document.getElementById('hud-course').textContent;
      FF.advance(0.1, 60, false);
      return { plan, card, mat, hud, course, hint, wind, wallet0, wallet1, report, nextTrial, saved, again, hudAgain, best: FF.Drill.best() };
    });
    console.log('run', JSON.stringify({ ...run, saved: run.saved.days }));
    const laneName = await page.evaluate(p => FF.SafetyMat.laneName(p.stage, p.lane), run.plan);
    assert.match(run.card, /Daily drill/i);
    assert.ok(run.card.includes(laneName), `the drill card does not name the mat lane (${laneName})`);
    assert.match(run.card, new RegExp(`Target ${run.plan.target}`));
    assert.equal(run.course, run.plan.stage, 'the drill did not start on its stage');
    assert.match(run.hud, /^Daily drill · /);
    assert.equal(run.mat.lane, run.plan.lane, 'the mat is not in the drill lane');
    assert.ok(run.hint.includes(laneName), 'the aim hint does not name the drill lane');
    if (run.plan.wind) assert.match(run.hint, /crosswind/);
    assert.match(run.report, /Daily drill · \d+/i);
    assert.equal(run.wind.current, run.plan.wind, 'the visible wind is not the drill wind');
    assert.match(run.wind.hud, new RegExp(`DAILY DRILL · TARGET ${run.plan.target}`, 'i'));
    if (run.plan.wind) { assert.ok(run.wind.shown > 0.1, 'no wind streaks on a windy drill'); assert.match(run.wind.hud, /WIND/i); }
    const paid = run.report.match(/Target met · \+(\d+) credits/i);
    if (paid) assert.ok(run.wallet1 - run.wallet0 >= Number(paid[1]), 'the drill reward did not reach the Gear wallet');
    else assert.doesNotMatch(run.report, /credits/i);
    assert.equal(run.nextTrial, false, 'the drill report offers the next trial');
    assert.equal(run.saved.days?.[run.plan.date]?.best, run.best);
    assert.match(run.report, new RegExp(`Today's best ${run.best}`, 'i'));
    assert.equal(run.again.x, run.mat.x, 'a retry moved the drill mat');
    assert.equal(run.again.z, run.mat.z, 'a retry moved the drill mat');
    assert.match(run.hudAgain, /^Daily drill · /);

    const left = await page.evaluate(() => {
      FF.advance(0.1, 60, false);
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      // a sure pass pays the first-met reward once, then not again the same day
      const w0 = FF.Gear.balance(), first = FF.Drill.finish({ passed: true }, 200), w1 = FF.Gear.balance(), second = FF.Drill.finish({ passed: true }, 200);
      const reward = { first: first.credits, paid: w1 - w0, second: second.credits, html: first.html.replace(/<[^>]+>/g, ' ') };
      document.getElementById('coursesbtn').click(); FF.advance(0.1, 60, false);
      return { reward, active: FF.Drill.active, hud: document.getElementById('hud-course').textContent };
    });
    console.log('reward', JSON.stringify(left.reward));
    if (!paid) {
      assert.equal(left.reward.first, 20, 'the first target met did not pay 20 credits');
      assert.equal(left.reward.paid, 20, 'the reward did not reach the Gear wallet');
      assert.match(left.reward.html, /Target met · \+20 credits/i);
    }
    assert.equal(left.reward.second, 0, 'the drill paid twice in one day');
    assert.equal(left.active, null, 'the course picker did not end the drill');
    assert.doesNotMatch(left.hud, /Daily drill/);
    await legacyMode(page, 'drill');
    assert.ok(await page.isVisible('#drillbtn'), 'the drill card is gone from the Safety briefing');
    const lesson = await page.evaluate(() => {
      document.getElementById('drillbtn').click();
      const started = !!FF.Drill.active;
      localStorage.setItem('ff-tutorial-v1', 'safety');
      document.getElementById('settingsbtn').click();
      document.getElementById('pm-tutorial').click();
      FF.advance(0.1, 60, false);
      return { started, lesson: FF.Tutorial.active, mode: FF.mode, drill: FF.Drill.active,
        wind: FF.Wind.current(), targetHidden: document.getElementById('iron-hud').hidden };
    });
    assert.deepEqual(lesson, { started: true, lesson: true, mode: 'arcade', drill: null, wind: 0, targetHidden: true });

    assert.deepEqual(errors, []);
    console.log('PASS daily-drill');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
