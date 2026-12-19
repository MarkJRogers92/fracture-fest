// Acceptance test for 1.38: stunt contracts for the new rides and Career Chapter 5 ("Outpatients").
// - Each new ride has a contract on one course (Swivel Shift: chair on the Steps; Recall Notice: wagon on the
//   Loading Dock; Code Blue: gurney on the Parkade). The picker names the ride and its lock; picking an open one
//   switches to that ride.
// - A perfect bail clears each one: the chair lands a flat spin on its feet, the wagon's sideways bail counts,
//   the gurney's full-charge throw clears 25 m.
// - Chapter 5 opens at 45 Career stars and lends its ride even while that ride is locked in Arcade; the next
//   Arcade run hands the locked ride back for the cart.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const starsFixture = n => JSON.stringify({ plaza: { best: 1, cleared: Array.from({ length: n }, (_, i) => 'fixture' + i) } });

const open = async (browser, init) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(init => {
    localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
    for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v);
  }, init);
  await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=ride-contracts');
  await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await page.evaluate(() => { FF.manualFrames = true; });
  return { page, errors };
};
// one run with a perfect bail (arrow held as Space goes down for a sideways bail); returns what the contract saw
const run = (page, { charge = 0.95, side = '' } = {}) => page.evaluate(([charge, side]) => {
  document.getElementById('startbtn')?.click(); FF.advance(0.2, 30, false);
  // The peak can occur on an odd simulation tick. Sampling every other tick
  // can miss 100% entirely and let the meter swing back down before release.
  FF.key('Space'); for (let i = 0; i < 120 && FF.G.charge < charge; i++) FF.advance(1 / 60, 60, false);
  if (FF.G.charge < charge) throw new Error('Charge target missed');
  FF.key('Space', 'keyup');
  let bailed = false;
  for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) {
    FF.advance(1 / 30, 30, false);
    const cue = document.getElementById('huckCue');
    if (!bailed && cue && !cue.hidden && !cue.classList.contains('bail-soon')) {
      if (side) FF.key(side);
      FF.key('Space'); FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup'); bailed = true;
      if (side) FF.key(side, 'keyup');
    }
  }
  for (let i = 0; i < 1500 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
  FF.advance(0.1, 30, true);
  const report = document.querySelector('.stunt-contract-report');
  return {
    state: FF.G.state, ride: FF.Vehicles.current.id, huck: Boolean(FF.run.huck), side: Boolean(FF.run.sideBail), throw: +(FF.run.throwDist ?? 0).toFixed(1),
    tricks: (FF.run.tricks || []).map(t => `${t.name}/${t.landing}`), contract: report?.querySelector('h3')?.textContent ?? '',
    goals: [...(report?.querySelectorAll('li') ?? [])].map(li => li.textContent.trim()),
  };
}, [charge, side]);
const pick = (page, id) => page.evaluate(id => { const s = document.getElementById('stunt-contract-picker'); s.value = id; s.onchange(); }, id);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    // ---- fresh save: the ride contract shows its lock and does not switch ride ----
    {
      const { page, errors } = await open(browser, {});
      await page.click('#venue-change'); await page.click('[data-course="plaza"]');
      const opt = await page.evaluate(() => [...document.querySelectorAll('#stunt-contract-picker option')].map(o => o.textContent).find(t => /Swivel Shift/.test(t)));
      assert.match(opt, /Swivel Shift · Office chair 🔒 ★ 8/);
      await pick(page, 'swivel-shift');
      assert.equal(await page.evaluate(() => FF.Vehicles.current.id), 'cart', 'a locked ride contract keeps the cart');
      assert.match(await page.textContent('#stunt-contract-brief'), /Ride the office chair .* unlocks at ★ 8/);
      await pick(page, '');
      assert.deepEqual(errors, []);
      await page.close();
    }
    // ---- 12 stars: each contract switches to its ride and clears with a perfect bail ----
    {
      const { page, errors } = await open(browser, { 'ff-course-records-v1': starsFixture(12) });
      const cases = [
        { course: 'plaza', id: 'swivel-shift', ride: 'chair', name: 'Swivel Shift', opts: { charge: 0.95 } },
        { course: 'loading-dock', id: 'recall-notice', ride: 'wagon', name: 'Recall Notice', opts: { charge: 0.9, side: 'ArrowLeft' } },
        { course: 'garage', id: 'code-blue', ride: 'gurney', name: 'Code Blue', opts: { charge: 1 } },
      ];
      for (const c of cases) {
        await page.click('#ride-change'); await page.click('[data-ride="cart"]'); await page.click('#venue-change'); await page.click(`[data-course="${c.course}"]`);
        await pick(page, c.id);
        assert.equal(await page.evaluate(() => FF.Vehicles.current.id), c.ride, `${c.name} switches to the ${c.ride}`);
        const r = await run(page, c.opts);
        console.log(c.id, JSON.stringify(r));
        assert.equal(r.state, 'report'); assert.equal(r.ride, c.ride); assert.ok(r.huck, `${c.name}: perfect bail`);
        assert.match(r.contract, new RegExp(c.name));
        assert.match(r.goals[0], /^Met Ride the /);
        if (c.id === 'swivel-shift') assert.ok(r.goals.some(g => /^Met Land a flat spin on your feet/.test(g)), 'chair lands a flat spin on its feet');
        if (c.id === 'recall-notice') assert.ok(r.goals.some(g => /^Met Perfect sideways bail/.test(g)), 'wagon sideways bail counts');
        if (c.id === 'code-blue') { assert.ok(r.throw >= 25, `gurney thrown ${r.throw} m`); assert.match(r.contract, /Cleared|First clear/); }
        await pick(page, '');
        await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      }
      // the wrong ride misses the ride goal
      await page.click('#venue-change'); await page.click('[data-course="garage"]'); await pick(page, 'code-blue'); await page.click('#ride-change'); await page.click('[data-ride="cart"]');
      const wrong = await run(page, { charge: 1 });
      assert.match(wrong.goals[0], /^Missed Ride the gurney/);
      assert.deepEqual(errors, []);
      await page.close();
    }
    // ---- Career Chapter 5 with a ride still locked in Arcade ----
    {
      const probe = await open(browser, {});
      const ids = await probe.page.evaluate(() => FF.Career.CONTRACTS.filter(c => c.ch < 5).map(c => c.id).slice(0, 15));
      const chapter = await probe.page.evaluate(() => FF.Career.CHAPTERS.find(ch => ch.n === 5));
      await probe.page.close();
      assert.equal(chapter.stars, 45);
      const save = { stars: {}, goalMasks: {}, legacyPaid: {}, pick: 'stat' };
      for (const id of ids) { save.stars[id] = 3; save.goalMasks[id] = 7; save.legacyPaid[id] = 3; }
      const { page, errors } = await open(browser, { 'ff-career-v1': JSON.stringify(save) });
      assert.equal(await page.evaluate(() => [FF.Career.stars(), FF.Unlocks.stars()].join()), '45,0');
      await page.click('[data-mode="career"]'); await page.waitForTimeout(300);
      await page.click('[data-contract="stat"]'); await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => document.querySelector('[data-contract="stat"]').disabled), false, 'chapter 5 is open');
      await page.click('#startbtn');
      assert.deepEqual(await page.evaluate(() => [FF.Career.active?.id, FF.Vehicles.current.id, FF.course.id]), ['stat', 'gurney', 'garage'], 'Career lends the gurney');
      const r = await page.evaluate(() => {
        FF.advance(0.2, 30, false); FF.key('Space'); for (let i = 0; i < 120 && FF.G.charge < 1; i++) FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup');
        let bailed = false;
        for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) { FF.advance(1 / 30, 30, false); const cue = document.getElementById('huckCue'); if (!bailed && !cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup'); bailed = true; } }
        for (let i = 0; i < 1500 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        FF.advance(0.1, 30, true);
        return { throw: +(FF.run.throwDist ?? 0).toFixed(1), starsStat: FF.Career.starsOf('stat'), total: Math.round(FF.run.total ?? 0) };
      });
      console.log('career stat', JSON.stringify(r));
      assert.ok(r.starsStat >= 2, `Stat! earns its throw stars (${r.starsStat})`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.click('[data-mode="arcade"]'); await page.waitForTimeout(200);
      await page.click('#startbtn'); await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => FF.Vehicles.current.id), 'cart', 'the lent gurney goes back for an Arcade run');
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS ride-contracts');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
