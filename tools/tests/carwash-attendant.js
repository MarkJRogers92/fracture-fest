// Acceptance test for 1.26: the Car Wash attendant.
// - On the Car Wash, in Arcade and in Safety Trials: he stands on the ground by the front corner of the foam pit, off
//   the cart's line and outside the pit, faces the cart while you aim and waves you in now and then.
// - Launching gets a wave and a "NEXT!". Once the rider is down he jogs to the edge of the pit (never into it) and
//   takes out his phone, with an "UH, BOSS?", soon enough to be seen before the report.
// - A retry puts him back by the pit. He is not on other courses.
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
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=carwash-attendant';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => FF.Attendant.load());
    await page.waitForFunction(() => FF.Attendant.loaded, null, { timeout: 60000 });

    for (const mode of ['arcade', 'safety']) {
      const run = await page.evaluate(mode => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-course="carwash"]').click(); document.querySelector(`[data-mode=${mode}]`).click(); FF.advance(0.1, 60, false);
        document.getElementById('startbtn').click(); FF.advance(0.6, 60, false);
        const a = FF.Attendant.root.position, s = FF.course.start;
        const out = { mode: FF.mode, course: FF.course.id, visible: FF.Attendant.visible, task: FF.Attendant.task, at: [a.x, a.y, a.z], ground: FF.course.groundAt(a.x, a.z), side: Math.abs(a.x - s.x) };
        const c = FF.cart.translation(), yaw = FF.Attendant.root.rotation.y;
        out.facing = Math.cos(yaw - Math.atan2(c.x - a.x, c.z - a.z));
        let waved = false;
        for (let i = 0; i < 8 * 30 && !waved; i++) { FF.advance(1 / 30, 30, false); waved = FF.Attendant.playing === 'wave'; }
        out.wavedIn = waved;
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.7; FF.key('Space', 'keyup');
        const tasks = [], clips = new Set(); let next = false, boss = false, inPit = false, callAt = null, reportAt = null;
        const said = () => FF.texts.some(t => t.life > 0 && t.s.visible && Math.hypot(t.s.position.x - a.x, t.s.position.z - a.z) < 1.2 && t.s.position.y > a.y + 1.6);
        for (let i = 0; i < 25 * 60; i++) {
          if (FF.G.state === 'report') { reportAt ??= i / 60; if (!FF.Attendant.busy) break; }
          FF.advance(1 / 60, 60, false);
          const task = FF.Attendant.task;
          if (tasks.at(-1) !== task) {
            tasks.push(task);
            if (task === 'send') next = said();
            if (task === 'call') { callAt = i / 60; boss = said(); }
          }
          clips.add(FF.Attendant.playing);
          // the pit, with its rim
          if (Math.abs(a.x) < 4.95 && a.z > 8.5 && a.z < 17) inPit = true;
        }
        out.tasks = tasks; out.clips = [...clips]; out.next = next; out.boss = boss; out.inPit = inPit; out.callAt = callAt; out.reportAt = reportAt;
        out.state = FF.G.state; out.busy = FF.Attendant.busy;
        FF.key('KeyR'); FF.advance(0.3, 60, false);
        out.back = { task: FF.Attendant.task, at: [a.x, a.z] };
        return out;
      }, mode);
      console.log(mode, JSON.stringify(run));
      assert.equal(run.course, 'carwash');
      assert.ok(run.visible, `${mode}: the attendant is not at the Car Wash`);
      assert.equal(run.task, 'post');
      assert.ok(Math.abs(run.at[1] - run.ground) < 0.05, `${mode}: the attendant is not standing on the ground`);
      assert.ok(run.side > 4.5, `${mode}: the attendant stands in the cart's line`);
      assert.ok(run.facing > 0.8, `${mode}: the attendant is not facing the cart while you aim`);
      assert.ok(run.wavedIn, `${mode}: the attendant never waved the cart in`);
      assert.deepEqual(run.tasks.slice(0, 4), ['send', 'watch', 'jog', 'call'], `${mode}: the attendant's routine ran out of order (${run.tasks})`);
      assert.ok(['wave', 'run', 'phone'].every(c => run.clips.includes(c)), `${mode}: a clip did not play (${run.clips})`);
      assert.ok(run.next, `${mode}: no "NEXT!" on launch`);
      assert.ok(run.boss, `${mode}: no "UH, BOSS?" on the phone`);
      assert.equal(run.inPit, false, `${mode}: the attendant walked into the foam pit`);
      assert.ok(run.callAt !== null && (run.reportAt === null || run.callAt <= run.reportAt + 0.5), `${mode}: the call came too late to be seen (${run.callAt} s, report at ${run.reportAt} s)`);
      assert.equal(run.busy, false, `${mode}: the attendant kept the report drawing for good`);
      assert.equal(run.back.task, 'post', `${mode}: a retry did not put the attendant back by the pit`);
      assert.ok(Math.hypot(run.back.at[0] - run.at[0], run.back.at[1] - run.at[2]) < 0.05, `${mode}: a retry left the attendant away from his spot`);
    }

    const away = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="plaza"]').click(); FF.advance(0.1, 60, false);
      return { plaza: FF.Attendant.visible };
    });
    console.log('away', JSON.stringify(away));
    assert.equal(away.plaza, false, 'the attendant shows on the plaza');
    assert.deepEqual(errors, []);
    console.log('carwash-attendant: PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
